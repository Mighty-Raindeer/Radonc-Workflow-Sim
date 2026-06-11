import { describe, expect, it } from 'vitest'
import { cloneScenario, defaultScenario } from '../model/defaultScenario'
import { Patient, ScenarioConfig } from '../model/types'
import {
	chooseNextPath,
	getStageServiceHours,
	runSimulation,
} from '../simulation/discreteEventEngine'
import { weightedChoice } from '../simulation/distributions'
import { generatePatients } from '../simulation/patientGenerator'
import { SeededRng } from '../simulation/rng'

function makePatient(complexity: Patient['planComplexity']): Patient {
	return {
		id: 'P0001',
		arrivalTime: 0,
		diseaseSite: 'breast',
		urgency: 'routine',
		planComplexity: complexity,
		fractionCount: 5,
		treatmentSlotMinutes: 20,
		history: [],
		treatmentSchedule: [],
		exitedEarly: false,
	}
}

describe('simulation primitives', () => {
	it('selects weighted entries deterministically', () => {
		const rng = new SeededRng(123)
		const picks = Array.from({ length: 4 }, () =>
			weightedChoice(rng, [
				{ value: 'a', weight: 1 },
				{ value: 'b', weight: 4 },
			])
		)

		expect(picks).toEqual(['b', 'b', 'a', 'b'])
	})

	it('generates patients with deterministic properties', () => {
		const scenario = cloneScenario(defaultScenario)
		scenario.simulationLengthDays = 3
		const patients = generatePatients(scenario, new SeededRng(42))

		expect(patients.length).toBeGreaterThan(0)
		expect(patients[0].id).toBe('P0001')
		expect(patients[0].treatmentSlotMinutes).toBeGreaterThan(0)
	})

	it('applies complexity service factors to scaled stages', () => {
		const scenario = cloneScenario(defaultScenario)
		const planning = scenario.graph.stages.find((stage) => stage.id === 'treatmentPlanning')
		if (!planning) {
			throw new Error('Planning stage missing')
		}

		expect(getStageServiceHours(scenario, planning, 'standardIMRT')).toBe(6)
		expect(getStageServiceHours(scenario, planning, 'srs')).toBeCloseTo(12)
	})
})

describe('graph routing', () => {
	const stages = new Map(
		cloneScenario(defaultScenario).graph.stages.map((stage) => [stage.id, stage])
	)

	it('splits flow proportionally to openFraction', () => {
		const rng = new SeededRng(99)
		const paths = [
			{ id: 'a', fromStageId: 'consult', toStageId: 'ctSimulation', openFraction: 1, allowedComplexities: [] },
			{ id: 'b', fromStageId: 'consult', toStageId: 'imageImport', openFraction: 0.5, allowedComplexities: [] },
		]

		let aCount = 0
		const draws = 3000
		for (let index = 0; index < draws; index += 1) {
			const pick = chooseNextPath(rng, makePatient('standardIMRT'), paths, stages, new Map())
			if (pick?.id === 'a') aCount += 1
		}

		// 1 : 0.5 weights → ~2/3 of patients take path a
		expect(aCount / draws).toBeGreaterThan(0.62)
		expect(aCount / draws).toBeLessThan(0.71)
	})

	it('never routes down closed paths', () => {
		const rng = new SeededRng(7)
		const paths = [
			{ id: 'open', fromStageId: 'consult', toStageId: 'ctSimulation', openFraction: 1, allowedComplexities: [] },
			{ id: 'closed', fromStageId: 'consult', toStageId: 'imageImport', openFraction: 0, allowedComplexities: [] },
		]

		for (let index = 0; index < 200; index += 1) {
			const pick = chooseNextPath(rng, makePatient('standardIMRT'), paths, stages, new Map())
			expect(pick?.id).toBe('open')
		}
	})

	it('respects complexity restrictions on paths', () => {
		const rng = new SeededRng(11)
		const paths = [
			{
				id: 'srs-only',
				fromStageId: 'consult',
				toStageId: 'ctSimulation',
				openFraction: 1,
				allowedComplexities: ['srs' as const],
			},
			{
				id: 'everyone',
				fromStageId: 'consult',
				toStageId: 'imageImport',
				openFraction: 1,
				allowedComplexities: [],
			},
		]

		for (let index = 0; index < 100; index += 1) {
			const pick = chooseNextPath(rng, makePatient('standardIMRT'), paths, stages, new Map())
			expect(pick?.id).toBe('everyone')
		}

		const srsPicks = new Set(
			Array.from({ length: 100 }, () =>
				chooseNextPath(rng, makePatient('srs'), paths, stages, new Map())?.id
			)
		)
		expect(srsPicks).toEqual(new Set(['srs-only', 'everyone']))
	})

	it('returns null when no eligible path exists', () => {
		const rng = new SeededRng(3)
		const paths = [
			{
				id: 'srs-only',
				fromStageId: 'consult',
				toStageId: 'ctSimulation',
				openFraction: 1,
				allowedComplexities: ['srs' as const],
			},
		]

		const pick = chooseNextPath(rng, makePatient('standardIMRT'), paths, stages, new Map())
		expect(pick).toBeNull()
	})
})

describe('end-to-end simulation', () => {
	it('queues patients when capacity is constrained', () => {
		const scenario = makeTightScenario()
		const result = runSimulation(scenario)

		expect(result.stageMetrics.consult.averageWaitHours).toBeGreaterThan(0)
		expect(result.stageMetrics.consult.utilization).toBeGreaterThan(0.9)
	})

	it('tracks lateness when due dates are shorter than service demand', () => {
		const scenario = makeTightScenario()
		const planning = scenario.graph.stages.find((stage) => stage.id === 'treatmentPlanning')
		if (!planning) {
			throw new Error('Planning stage missing')
		}
		planning.dueDateHours = 1

		const result = runSimulation(scenario)
		expect(result.stageMetrics.treatmentPlanning.overdueRate).toBeGreaterThan(0)
	})

	it('schedules fractions across multiple treatment days', () => {
		const scenario = cloneScenario(defaultScenario)
		scenario.arrivalRatePerDay = 1
		scenario.simulationLengthDays = 2
		scenario.fractionDistribution = [{ value: 3, weight: 1 }]
		scenario.complexityDistribution = [{ value: 'srs', weight: 1 }]

		const result = runSimulation(scenario)
		const patient = result.completedPatients[0]

		expect(patient?.treatmentSchedule.length).toBe(3)
		expect(patient?.treatmentSchedule[1].startAt).toBeGreaterThan(
			(patient?.treatmentSchedule[0].startAt ?? 0) + 23
		)
	})

	it('marks patients exited early when restrictions block every path', () => {
		const scenario = cloneScenario(defaultScenario)
		const referralOut = scenario.graph.paths.find((path) => path.fromStageId === 'referral')
		if (!referralOut) {
			throw new Error('Referral path missing')
		}
		referralOut.allowedComplexities = ['srs']
		scenario.complexityDistribution = [{ value: 'standardIMRT', weight: 1 }]
		scenario.simulationLengthDays = 5

		const result = runSimulation(scenario)
		expect(result.summary.totalPatientsExitedEarly).toBe(result.patients.length)
		expect(result.summary.totalPatientsReachedTreatmentStart).toBe(0)
	})

	it('is deterministic for a fixed seed', () => {
		const a = runSimulation(cloneScenario(defaultScenario))
		const b = runSimulation(cloneScenario(defaultScenario))

		expect(a.summary).toEqual(b.summary)
	})
})

function makeTightScenario(): ScenarioConfig {
	const scenario = cloneScenario(defaultScenario)
	scenario.seed = 7
	scenario.arrivalRatePerDay = 4
	scenario.simulationLengthDays = 5

	const consult = scenario.graph.stages.find((stage) => stage.id === 'consult')
	const planning = scenario.graph.stages.find((stage) => stage.id === 'treatmentPlanning')
	if (!consult || !planning) {
		throw new Error('Expected default stages missing')
	}

	consult.unitCount = 1
	consult.hoursPerDay = 1
	consult.fte = 1
	planning.unitCount = 1
	planning.hoursPerDay = 2

	return scenario
}
