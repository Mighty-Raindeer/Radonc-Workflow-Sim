import { PathDefinition, StageDefinition, WorkflowGraph } from './types'

interface StageSeed {
	id: string
	label: string
	serviceHours: number
	scaleByComplexity?: boolean
	unitCount: number
	fte?: number
	hoursPerDay: number
	dueDateHours: number
}

const STAGE_SEEDS: StageSeed[] = [
	{ id: 'referral', label: 'Referral', serviceHours: 0.5, unitCount: 2, hoursPerDay: 8, dueDateHours: 24 },
	{ id: 'consult', label: 'Consult', serviceHours: 1, unitCount: 3, hoursPerDay: 4, dueDateHours: 72 },
	{ id: 'ctSimulation', label: 'CT Simulation', serviceHours: 1, unitCount: 2, hoursPerDay: 8, dueDateHours: 120 },
	{ id: 'imageImport', label: 'Import / Fusion', serviceHours: 0.75, unitCount: 2, hoursPerDay: 6, dueDateHours: 24 },
	{ id: 'contouring', label: 'Contouring', serviceHours: 3, scaleByComplexity: true, unitCount: 5, hoursPerDay: 6, dueDateHours: 72 },
	{ id: 'preplanning', label: 'Preplanning', serviceHours: 2, scaleByComplexity: true, unitCount: 3, hoursPerDay: 6, dueDateHours: 24 },
	{ id: 'treatmentPlanning', label: 'Planning', serviceHours: 6, scaleByComplexity: true, unitCount: 6, hoursPerDay: 7, dueDateHours: 120 },
	{ id: 'physicianReview', label: 'Physician Review', serviceHours: 1, scaleByComplexity: true, unitCount: 3, hoursPerDay: 3, dueDateHours: 24 },
	{ id: 'approval', label: 'Approval', serviceHours: 0.5, unitCount: 3, hoursPerDay: 2, dueDateHours: 24 },
	{ id: 'emrDocumentation', label: 'EMR / Documentation', serviceHours: 1, unitCount: 2, hoursPerDay: 8, dueDateHours: 24 },
	{ id: 'physicsChartCheck', label: 'Physics Chart Check', serviceHours: 1.5, scaleByComplexity: true, unitCount: 4, hoursPerDay: 4, dueDateHours: 24 },
	{ id: 'machineScheduling', label: 'Machine Scheduling', serviceHours: 0.5, unitCount: 2, hoursPerDay: 8, dueDateHours: 24 },
]

function makeStage(seed: StageSeed): StageDefinition {
	return {
		id: seed.id,
		kind: 'stage',
		label: seed.label,
		serviceHours: seed.serviceHours,
		scaleByComplexity: seed.scaleByComplexity ?? false,
		unitCount: seed.unitCount,
		fte: seed.fte ?? 1,
		hoursPerDay: seed.hoursPerDay,
		calendar: 'businessDays',
		dueDateHours: seed.dueDateHours,
		allowedComplexities: [],
	}
}

function makePath(
	fromStageId: string,
	toStageId: string,
	openFraction = 1
): PathDefinition {
	return {
		id: `${fromStageId}->${toStageId}`,
		fromStageId,
		toStageId,
		openFraction,
		allowedComplexities: [],
	}
}

/**
 * Default referral-to-treatment workflow: a linear chain with rework expressed
 * as backward paths. A rework path with openFraction 0.12 competing against a
 * fully open forward path receives 0.12 / 1.12 ≈ 11% of patients leaving the
 * stage.
 */
export function buildDefaultWorkflowGraph(): WorkflowGraph {
	const stages: StageDefinition[] = [
		{
			id: 'arrivals',
			kind: 'start',
			label: 'Patient Arrivals',
			serviceHours: 0,
			scaleByComplexity: false,
			unitCount: 1,
			fte: 1,
			hoursPerDay: 24,
			calendar: 'allDays',
			dueDateHours: 0,
			allowedComplexities: [],
		},
		...STAGE_SEEDS.map(makeStage),
		{
			id: 'treatment',
			kind: 'treatment',
			label: 'Treatment (Linacs)',
			serviceHours: 0,
			scaleByComplexity: false,
			unitCount: 5,
			fte: 1,
			hoursPerDay: 8,
			calendar: 'businessDays',
			dueDateHours: 120,
			allowedComplexities: [],
		},
	]

	const chain = ['arrivals', ...STAGE_SEEDS.map((seed) => seed.id), 'treatment']
	const paths: PathDefinition[] = []
	for (let index = 0; index < chain.length - 1; index += 1) {
		paths.push(makePath(chain[index], chain[index + 1]))
	}

	paths.push(makePath('physicianReview', 'treatmentPlanning', 0.12))
	paths.push(makePath('physicsChartCheck', 'treatmentPlanning', 0.07))
	paths.push(makePath('physicsChartCheck', 'emrDocumentation', 0.04))

	return { stages, paths }
}
