import { CalendarBehavior, StageDefinition, TreatmentFractionBooking, WorkflowGraph } from '../model/types'

const WORKDAY_START_HOUR = 8
const HOURS_PER_DAY = 24

interface UnitState {
	usedByDay: Map<number, number>
}

interface PoolConfig {
	stageId: string
	/** Work amount one unit can complete per day: hours for stages, minutes for treatment. */
	capacityPerUnitPerDay: number
	availabilityHoursPerDay: number
	calendar: CalendarBehavior
	unitCount: number
}

interface SegmentPlan {
	dayIndex: number
	amount: number
	startAt: number
	endAt: number
}

export interface ResourceAllocation {
	startAt: number
	endAt: number
	serviceHours: number
	segments: SegmentPlan[]
}

interface CandidatePlan extends ResourceAllocation {
	unitIndex: number
}

function poolConfigForStage(stage: StageDefinition): PoolConfig {
	const perUnitPerDay =
		stage.kind === 'treatment'
			? stage.hoursPerDay * 60 * stage.fte
			: stage.hoursPerDay * stage.fte

	return {
		stageId: stage.id,
		capacityPerUnitPerDay: perUnitPerDay,
		availabilityHoursPerDay: stage.hoursPerDay,
		calendar: stage.calendar,
		unitCount: Math.max(1, Math.round(stage.unitCount)),
	}
}

/**
 * Allocates work onto per-stage pools of units using day-bucket capacity.
 * Every stage owns its capacity: unitCount parallel units, each able to do
 * hoursPerDay × fte of work per working day.
 */
export class StageScheduler {
	private pools = new Map<string, { config: PoolConfig; units: UnitState[] }>()

	constructor(graph: WorkflowGraph) {
		for (const stage of graph.stages) {
			if (stage.kind === 'start') {
				continue
			}

			const config = poolConfigForStage(stage)
			this.pools.set(stage.id, {
				config,
				units: Array.from({ length: config.unitCount }, () => ({
					usedByDay: new Map<number, number>(),
				})),
			})
		}
	}

	allocate(stageId: string, amount: number, readyTime: number): ResourceAllocation {
		const pool = this.pools.get(stageId)
		if (!pool) {
			throw new Error(`Unknown stage pool: ${stageId}`)
		}

		if (amount <= 0 || pool.config.capacityPerUnitPerDay <= 0) {
			return { startAt: readyTime, endAt: readyTime, serviceHours: 0, segments: [] }
		}

		const candidates = pool.units.map((unit, unitIndex) =>
			this.simulateUnitPlan(pool.config, unit, amount, readyTime, unitIndex)
		)

		candidates.sort((a, b) => a.endAt - b.endAt || a.startAt - b.startAt)
		const selected = candidates[0]
		this.commitPlan(pool.units[selected.unitIndex], selected)
		return selected
	}

	scheduleTreatmentCourse(
		stageId: string,
		readyTime: number,
		fractionCount: number,
		slotMinutes: number
	): { firstStartAt: number; bookings: TreatmentFractionBooking[] } {
		const bookings: TreatmentFractionBooking[] = []
		let nextReadyTime = readyTime

		for (let fraction = 1; fraction <= fractionCount; fraction += 1) {
			const allocation = this.allocate(stageId, slotMinutes, nextReadyTime)
			bookings.push({
				fractionNumber: fraction,
				startAt: allocation.startAt,
				endAt: allocation.endAt,
				stageId,
			})
			nextReadyTime = allocation.startAt + HOURS_PER_DAY
		}

		return {
			firstStartAt: bookings[0]?.startAt ?? readyTime,
			bookings,
		}
	}

	getStageDemandAndCapacity(horizonHours: number): Record<string, { demand: number; capacity: number }> {
		const horizonDays = Math.max(1, Math.ceil(horizonHours / HOURS_PER_DAY))
		const metrics: Record<string, { demand: number; capacity: number }> = {}

		for (const [stageId, pool] of this.pools.entries()) {
			let demand = 0
			for (const unit of pool.units) {
				for (const value of unit.usedByDay.values()) {
					demand += value
				}
			}

			metrics[stageId] = {
				demand,
				capacity: pool.config.unitCount * pool.config.capacityPerUnitPerDay * horizonDays,
			}
		}

		return metrics
	}

	private simulateUnitPlan(
		config: PoolConfig,
		unit: UnitState,
		amount: number,
		readyTime: number,
		unitIndex: number
	): CandidatePlan {
		const usedByDay = new Map(unit.usedByDay)
		const segments: SegmentPlan[] = []
		let remaining = amount
		let cursor = Math.max(0, readyTime)
		let startAt = -1

		while (remaining > 1e-9) {
			const dayIndex = Math.floor(cursor / HOURS_PER_DAY)
			if (!this.isWorkingDay(dayIndex, config.calendar)) {
				cursor = this.nextWorkdayStart(dayIndex + 1)
				continue
			}

			const dayStart = this.nextWorkdayStart(dayIndex)
			const dayEnd = dayStart + config.availabilityHoursPerDay

			if (cursor >= dayEnd) {
				cursor = this.nextWorkdayStart(dayIndex + 1)
				continue
			}

			const usedAmount = usedByDay.get(dayIndex) ?? 0
			if (usedAmount >= config.capacityPerUnitPerDay) {
				cursor = this.nextWorkdayStart(dayIndex + 1)
				continue
			}

			const capacityRemaining = config.capacityPerUnitPerDay - usedAmount
			const earliestFreeAt =
				dayStart + (usedAmount / config.capacityPerUnitPerDay) * config.availabilityHoursPerDay
			const segmentStart = Math.max(cursor, dayStart, earliestFreeAt)

			if (segmentStart >= dayEnd) {
				cursor = this.nextWorkdayStart(dayIndex + 1)
				continue
			}

			const wallHoursRemaining = dayEnd - segmentStart
			const amountAvailableAfterStart =
				(wallHoursRemaining / config.availabilityHoursPerDay) * config.capacityPerUnitPerDay
			const segmentAmount = Math.min(remaining, capacityRemaining, amountAvailableAfterStart)
			const segmentDuration =
				(segmentAmount / config.capacityPerUnitPerDay) * config.availabilityHoursPerDay
			const segmentEnd = segmentStart + segmentDuration

			if (startAt < 0) {
				startAt = segmentStart
			}

			segments.push({
				dayIndex,
				amount: segmentAmount,
				startAt: segmentStart,
				endAt: segmentEnd,
			})
			usedByDay.set(dayIndex, usedAmount + segmentAmount)
			remaining -= segmentAmount
			cursor = segmentEnd >= dayEnd ? this.nextWorkdayStart(dayIndex + 1) : segmentEnd
		}

		return {
			unitIndex,
			startAt,
			endAt: segments[segments.length - 1].endAt,
			serviceHours: segments.reduce((sum, segment) => sum + (segment.endAt - segment.startAt), 0),
			segments,
		}
	}

	private commitPlan(unit: UnitState, plan: CandidatePlan): void {
		for (const segment of plan.segments) {
			unit.usedByDay.set(segment.dayIndex, (unit.usedByDay.get(segment.dayIndex) ?? 0) + segment.amount)
		}
	}

	private isWorkingDay(dayIndex: number, calendar: CalendarBehavior): boolean {
		if (calendar === 'businessDays') {
			const dayOfWeek = dayIndex % 7
			return dayOfWeek >= 0 && dayOfWeek <= 4
		}

		return true
	}

	private nextWorkdayStart(dayIndex: number): number {
		return dayIndex * HOURS_PER_DAY + WORKDAY_START_HOUR
	}
}
