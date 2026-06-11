import { SimulationResult } from '../model/types'

export interface ScenarioDelta {
	throughputDelta: number
	cycleTimeDeltaDays: number
	onTimeDelta: number
}

export function compareScenarioResults(base: SimulationResult, candidate: SimulationResult): ScenarioDelta {
	return {
		throughputDelta:
			candidate.summary.totalPatientsReachedTreatmentStart - base.summary.totalPatientsReachedTreatmentStart,
		cycleTimeDeltaDays:
			candidate.summary.averageReferralToTreatmentStartDays -
			base.summary.averageReferralToTreatmentStartDays,
		onTimeDelta: candidate.summary.percentStartedOnTime - base.summary.percentStartedOnTime,
	}
}
