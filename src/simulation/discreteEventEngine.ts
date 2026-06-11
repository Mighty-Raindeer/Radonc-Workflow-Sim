import {
	ComplexityLevel,
	PathDefinition,
	Patient,
	ScenarioConfig,
	StageDefinition,
	StageHistoryRecord,
} from '../model/types'
import { rankBottlenecks } from './bottlenecks'
import { finalizeResult, initializeStageMetrics } from './metrics'
import { generatePatients } from './patientGenerator'
import { SeededRng } from './rng'
import { StageScheduler } from './scheduler'

/** A patient revisits any single stage at most this many times (rework guard). */
export const MAX_STAGE_VISITS = 8

export function getStageServiceHours(
	scenario: ScenarioConfig,
	stage: StageDefinition,
	complexity: ComplexityLevel
): number {
	if (!stage.scaleByComplexity) {
		return stage.serviceHours
	}

	return stage.serviceHours * scenario.complexityServiceFactors[complexity]
}

function isComplexityAllowed(allowed: ComplexityLevel[], complexity: ComplexityLevel): boolean {
	return allowed.length === 0 || allowed.includes(complexity)
}

/**
 * Choose the next path leaving a stage. Eligible paths (open, complexity
 * allowed by both path and target stage, visit guard not exhausted) are drawn
 * with probability proportional to openFraction.
 */
export function chooseNextPath(
	rng: SeededRng,
	patient: Patient,
	outgoing: PathDefinition[],
	stageById: Map<string, StageDefinition>,
	visitCounts: Map<string, number>
): PathDefinition | null {
	const eligible = outgoing.filter((path) => {
		if (path.openFraction <= 0) return false
		if (!isComplexityAllowed(path.allowedComplexities, patient.planComplexity)) return false

		const target = stageById.get(path.toStageId)
		if (!target) return false
		if (!isComplexityAllowed(target.allowedComplexities, patient.planComplexity)) return false
		if ((visitCounts.get(target.id) ?? 0) >= MAX_STAGE_VISITS) return false

		return true
	})

	if (eligible.length === 0) {
		return null
	}

	const totalWeight = eligible.reduce((sum, path) => sum + path.openFraction, 0)
	const draw = rng.next() * totalWeight
	let cumulative = 0

	for (const path of eligible) {
		cumulative += path.openFraction
		if (draw <= cumulative) {
			return path
		}
	}

	return eligible[eligible.length - 1]
}

export function runSimulation(scenario: ScenarioConfig) {
	const rng = new SeededRng(scenario.seed)
	const patients = generatePatients(scenario, rng)
	const stageMetrics = initializeStageMetrics(scenario)
	const scheduler = new StageScheduler(scenario.graph)

	const stageById = new Map(scenario.graph.stages.map((stage) => [stage.id, stage]))
	const outgoingByStage = new Map<string, PathDefinition[]>()
	for (const path of scenario.graph.paths) {
		const list = outgoingByStage.get(path.fromStageId) ?? []
		list.push(path)
		outgoingByStage.set(path.fromStageId, list)
	}

	const startStage = scenario.graph.stages.find((stage) => stage.kind === 'start')

	for (const patient of patients) {
		if (!startStage) {
			patient.exitedEarly = true
			continue
		}

		let cursor = patient.arrivalTime
		const visitCounts = new Map<string, number>()
		let current: StageDefinition | undefined = startStage

		while (current) {
			const visitNumber = (visitCounts.get(current.id) ?? 0) + 1
			visitCounts.set(current.id, visitNumber)

			if (current.kind !== 'start') {
				const metric = stageMetrics[current.id]
				const dueAt = cursor + current.dueDateHours
				const queueEnteredAt = cursor

				let startedAt: number
				let completedAt: number

				if (current.kind === 'treatment') {
					const course = scheduler.scheduleTreatmentCourse(
						current.id,
						cursor,
						patient.fractionCount,
						patient.treatmentSlotMinutes
					)
					patient.treatmentSchedule = course.bookings
					patient.treatmentStartTime = course.firstStartAt
					startedAt = course.firstStartAt
					completedAt = course.firstStartAt
				} else {
					const allocation = scheduler.allocate(
						current.id,
						getStageServiceHours(scenario, current, patient.planComplexity),
						cursor
					)
					startedAt = allocation.startAt
					completedAt = allocation.endAt
				}

				const record: StageHistoryRecord = {
					stageId: current.id,
					queueEnteredAt,
					startedAt,
					completedAt,
					dueAt,
					waitHours: startedAt - queueEnteredAt,
					serviceHours: completedAt - startedAt,
					overdueHours: Math.max(0, completedAt - dueAt),
					visitNumber,
				}

				patient.history.push(record)
				if (metric) {
					metric.patientsEntered += 1
					metric.patientsCompleted += 1
					if (record.overdueHours > 0) {
						metric.overdueCount += 1
					}
					metric.queueIntervals.push({ start: queueEnteredAt, end: startedAt })
				}

				cursor = completedAt

				if (current.kind === 'treatment') {
					break
				}
			}

			const nextPath = chooseNextPath(
				rng,
				patient,
				outgoingByStage.get(current.id) ?? [],
				stageById,
				visitCounts
			)

			if (!nextPath) {
				patient.exitedEarly = patient.treatmentStartTime === undefined
				break
			}

			current = stageById.get(nextPath.toStageId)
		}
	}

	const horizonHours = scenario.simulationLengthDays * 24
	const baseResult = finalizeResult({
		scenario,
		patients,
		stageMetrics,
		stageDemandCapacity: scheduler.getStageDemandAndCapacity(horizonHours),
		horizonHours,
	})

	return {
		...baseResult,
		bottlenecks: rankBottlenecks(baseResult.stageMetrics),
	}
}
