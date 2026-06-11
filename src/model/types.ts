export type DiseaseSite = 'breast' | 'prostate' | 'lung' | 'headNeck' | 'cns' | 'gi'
export type Urgency = 'routine' | 'urgent' | 'emergent'
export type ComplexityLevel = 'simple2D3D' | 'standardIMRT' | 'complexIMRT' | 'sbrt' | 'srs'
export type CalendarBehavior = 'businessDays' | 'allDays'

export const COMPLEXITY_LEVELS: ComplexityLevel[] = [
	'simple2D3D',
	'standardIMRT',
	'complexIMRT',
	'sbrt',
	'srs',
]

export interface WeightedEntry<T> {
	value: T
	weight: number
}

export interface DiseaseSiteProfile {
	id: DiseaseSite
	label: string
	weight: number
}

/**
 * The workflow is a directed graph of stages connected by paths. Stage and
 * path ids are opaque strings so stages can be created freely on the canvas.
 */
export type StageKind = 'start' | 'stage' | 'treatment'

export interface StageDefinition {
	id: string
	kind: StageKind
	label: string
	/** Hours of work one patient requires at this stage. Ignored for start/treatment. */
	serviceHours: number
	/** Scale service hours by the patient's complexity service factor. */
	scaleByComplexity: boolean
	/** Parallel people or machines staffing this stage. */
	unitCount: number
	/** Availability fraction per unit: 0.5 = a half-FTE person or half-allocated machine. */
	fte: number
	/** Working window per unit per day, in hours. Treatment capacity is this × 60 minutes. */
	hoursPerDay: number
	calendar: CalendarBehavior
	dueDateHours: number
	/** Patients allowed to enter this stage. Empty = all complexities. */
	allowedComplexities: ComplexityLevel[]
}

export interface PathDefinition {
	id: string
	fromStageId: string
	toStageId: string
	/**
	 * Routing weight, 0..1. When several paths leave a stage, an eligible
	 * patient picks one with probability proportional to openFraction — a path
	 * staffed at 0.5 FTE receives half the flow of a fully open path. 0 closes
	 * the path entirely.
	 */
	openFraction: number
	/** Patients allowed to take this path. Empty = all complexities. */
	allowedComplexities: ComplexityLevel[]
}

export interface WorkflowGraph {
	stages: StageDefinition[]
	paths: PathDefinition[]
}

export interface ScenarioConfig {
	name: string
	seed: number
	arrivalRatePerDay: number
	simulationLengthDays: number
	graph: WorkflowGraph
	diseaseSites: DiseaseSiteProfile[]
	urgencyDistribution: WeightedEntry<Urgency>[]
	complexityDistribution: WeightedEntry<ComplexityLevel>[]
	fractionDistribution: WeightedEntry<number>[]
	treatmentSlotMinutesByComplexity: Record<ComplexityLevel, number>
	/** Service-time multiplier applied at stages with scaleByComplexity. */
	complexityServiceFactors: Record<ComplexityLevel, number>
}

export interface StageHistoryRecord {
	stageId: string
	queueEnteredAt: number
	startedAt: number
	completedAt: number
	dueAt: number
	waitHours: number
	serviceHours: number
	overdueHours: number
	/** How many times this patient has visited this stage, starting at 1. */
	visitNumber: number
}

export interface TreatmentFractionBooking {
	fractionNumber: number
	startAt: number
	endAt: number
	stageId: string
}

export interface Patient {
	id: string
	arrivalTime: number
	diseaseSite: DiseaseSite
	urgency: Urgency
	planComplexity: ComplexityLevel
	fractionCount: number
	treatmentSlotMinutes: number
	history: StageHistoryRecord[]
	treatmentSchedule: TreatmentFractionBooking[]
	treatmentStartTime?: number
	/** Set when no eligible open path existed to continue the workflow. */
	exitedEarly: boolean
}

export interface StageMetrics {
	stageId: string
	label: string
	kind: StageKind
	patientsEntered: number
	patientsCompleted: number
	averageQueueLength: number
	averageWaitHours: number
	maxWaitHours: number
	overdueCount: number
	overdueRate: number
	waitGrowthRate: number
	utilization: number
	demand: number
	capacity: number
	queueIntervals: Array<{ start: number; end: number }>
}

export interface BottleneckMetric {
	stageId: string
	label: string
	score: number
	utilization: number
	queueLength: number
	overdueRate: number
	waitGrowthRate: number
}

export interface SimulationSummary {
	totalPatientsGenerated: number
	totalPatientsReachedTreatmentStart: number
	totalPatientsExitedEarly: number
	averageReferralToTreatmentStartDays: number
	medianReferralToTreatmentStartDays: number
	percentStartedOnTime: number
	currentWip: number
	treatmentMachineOccupancy: number
}

export interface SimulationResult {
	scenario: ScenarioConfig
	patients: Patient[]
	summary: SimulationSummary
	stageMetrics: Record<string, StageMetrics>
	bottlenecks: BottleneckMetric[]
	horizonHours: number
	completedPatients: Patient[]
}
