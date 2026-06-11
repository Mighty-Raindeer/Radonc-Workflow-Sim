import { calculateUtilization } from '../analysis/capacityMath'
import { littleLaw } from '../analysis/littleLaw'
import {
	Patient,
	ScenarioConfig,
	SimulationResult,
	SimulationSummary,
	StageMetrics,
} from '../model/types'

function average(values: number[]): number {
	return values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length
}

function median(values: number[]): number {
	if (values.length === 0) {
		return 0
	}

	const sorted = [...values].sort((a, b) => a - b)
	const midpoint = Math.floor(sorted.length / 2)
	return sorted.length % 2 === 0
		? (sorted[midpoint - 1] + sorted[midpoint]) / 2
		: sorted[midpoint]
}

function calculateWaitGrowthRate(waits: number[]): number {
	if (waits.length < 2) {
		return 0
	}

	const chunkSize = Math.max(1, Math.floor(waits.length / 5))
	const early = average(waits.slice(0, chunkSize))
	const late = average(waits.slice(-chunkSize))
	return Math.max(0, late - early)
}

export function initializeStageMetrics(scenario: ScenarioConfig): Record<string, StageMetrics> {
	const metrics: Record<string, StageMetrics> = {}

	for (const stage of scenario.graph.stages) {
		if (stage.kind === 'start') {
			continue
		}

		metrics[stage.id] = {
			stageId: stage.id,
			label: stage.label,
			kind: stage.kind,
			patientsEntered: 0,
			patientsCompleted: 0,
			averageQueueLength: 0,
			averageWaitHours: 0,
			maxWaitHours: 0,
			overdueCount: 0,
			overdueRate: 0,
			waitGrowthRate: 0,
			utilization: 0,
			demand: 0,
			capacity: 0,
			queueIntervals: [],
		}
	}

	return metrics
}

export function finalizeResult(input: {
	scenario: ScenarioConfig
	patients: Patient[]
	stageMetrics: Record<string, StageMetrics>
	stageDemandCapacity: Record<string, { demand: number; capacity: number }>
	horizonHours: number
}): Omit<SimulationResult, 'bottlenecks'> {
	const latestTreatmentStart = Math.max(
		input.horizonHours,
		...input.patients.map((patient) => patient.treatmentStartTime ?? 0)
	)
	const completedPatients = input.patients.filter((patient) => patient.treatmentStartTime !== undefined)

	for (const metric of Object.values(input.stageMetrics)) {
		const waits = metric.queueIntervals.map((interval) => interval.end - interval.start)
		const totalWait = waits.reduce((sum, wait) => sum + wait, 0)
		metric.averageWaitHours = average(waits)
		metric.averageQueueLength = totalWait / latestTreatmentStart
		metric.maxWaitHours = waits.length === 0 ? 0 : Math.max(...waits)
		metric.overdueRate = metric.patientsCompleted === 0 ? 0 : metric.overdueCount / metric.patientsCompleted
		metric.waitGrowthRate = calculateWaitGrowthRate(waits)

		const demandCapacity = input.stageDemandCapacity[metric.stageId]
		if (demandCapacity) {
			metric.demand = demandCapacity.demand
			metric.capacity = demandCapacity.capacity
			metric.utilization = calculateUtilization(demandCapacity.demand, demandCapacity.capacity)
		}
	}

	const referralToStartDays = completedPatients.map(
		(patient) => ((patient.treatmentStartTime ?? patient.arrivalTime) - patient.arrivalTime) / 24
	)

	// On-time = total cycle within the sum of due-date allowances of the stages
	// this patient actually visited (rework visits extend the allowance).
	const onTimePatients = completedPatients.filter((patient) => {
		const allowedHours = patient.history.reduce(
			(sum, record) => sum + (record.dueAt - record.queueEnteredAt),
			0
		)
		return (patient.treatmentStartTime ?? 0) - patient.arrivalTime <= allowedHours
	})

	const currentWip = input.patients.filter(
		(patient) =>
			!patient.exitedEarly &&
			(patient.treatmentStartTime ?? Number.POSITIVE_INFINITY) > input.horizonHours
	).length

	const treatmentUtilizations = Object.values(input.stageMetrics)
		.filter((metric) => metric.kind === 'treatment')
		.map((metric) => metric.utilization)

	const summary: SimulationSummary = {
		totalPatientsGenerated: input.patients.length,
		totalPatientsReachedTreatmentStart: completedPatients.length,
		totalPatientsExitedEarly: input.patients.filter((patient) => patient.exitedEarly).length,
		averageReferralToTreatmentStartDays: average(referralToStartDays),
		medianReferralToTreatmentStartDays: median(referralToStartDays),
		percentStartedOnTime:
			completedPatients.length === 0 ? 0 : (onTimePatients.length / completedPatients.length) * 100,
		currentWip,
		treatmentMachineOccupancy: average(treatmentUtilizations),
	}

	const cycleTimeHours = average(referralToStartDays) * 24
	const throughputPerHour =
		completedPatients.length === 0 ? 0 : completedPatients.length / Math.max(1, latestTreatmentStart)
	const derivedWip = littleLaw(throughputPerHour, cycleTimeHours)
	summary.currentWip = Math.max(summary.currentWip, Math.round(derivedWip))

	return {
		scenario: input.scenario,
		patients: input.patients,
		completedPatients,
		stageMetrics: input.stageMetrics,
		summary,
		horizonHours: input.horizonHours,
	}
}
