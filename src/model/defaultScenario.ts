import { defaultComplexityServiceFactors } from './complexityProfiles'
import { diseaseSiteProfiles } from './diseaseSiteProfiles'
import { ScenarioConfig } from './types'
import { buildDefaultWorkflowGraph } from './workflowTemplates'

export const defaultScenario: ScenarioConfig = {
	name: 'Default Radiation Oncology Scenario',
	seed: 42,
	arrivalRatePerDay: 8,
	simulationLengthDays: 30,
	graph: buildDefaultWorkflowGraph(),
	diseaseSites: diseaseSiteProfiles,
	urgencyDistribution: [
		{ value: 'routine', weight: 75 },
		{ value: 'urgent', weight: 20 },
		{ value: 'emergent', weight: 5 },
	],
	complexityDistribution: [
		{ value: 'simple2D3D', weight: 18 },
		{ value: 'standardIMRT', weight: 40 },
		{ value: 'complexIMRT', weight: 20 },
		{ value: 'sbrt', weight: 16 },
		{ value: 'srs', weight: 6 },
	],
	fractionDistribution: [
		{ value: 1, weight: 8 },
		{ value: 3, weight: 6 },
		{ value: 5, weight: 16 },
		{ value: 10, weight: 18 },
		{ value: 15, weight: 12 },
		{ value: 20, weight: 10 },
		{ value: 25, weight: 14 },
		{ value: 30, weight: 10 },
		{ value: 35, weight: 4 },
		{ value: 40, weight: 2 },
	],
	treatmentSlotMinutesByComplexity: {
		simple2D3D: 15,
		standardIMRT: 20,
		complexIMRT: 20,
		sbrt: 30,
		srs: 45,
	},
	complexityServiceFactors: defaultComplexityServiceFactors,
}

export function cloneScenario(scenario: ScenarioConfig): ScenarioConfig {
	return structuredClone(scenario)
}
