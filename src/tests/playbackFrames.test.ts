import { describe, expect, it } from 'vitest'
import { computePlaybackFrame } from '../analysis/playbackFrames'
import { cloneScenario, defaultScenario } from '../model/defaultScenario'
import { Patient, StageHistoryRecord } from '../model/types'
import { runSimulation } from '../simulation/discreteEventEngine'

function makeRecord(
	stageId: string,
	queueEnteredAt: number,
	startedAt: number,
	completedAt: number,
	dueAt = queueEnteredAt + 100
): StageHistoryRecord {
	return {
		stageId,
		queueEnteredAt,
		startedAt,
		completedAt,
		dueAt,
		waitHours: startedAt - queueEnteredAt,
		serviceHours: completedAt - startedAt,
		overdueHours: Math.max(0, completedAt - dueAt),
		visitNumber: 1,
	}
}

function makePatient(
	id: string,
	arrivalTime: number,
	history: StageHistoryRecord[],
	treatmentStartTime?: number
): Patient {
	return {
		id,
		arrivalTime,
		diseaseSite: 'breast',
		urgency: 'routine',
		planComplexity: 'standardIMRT',
		fractionCount: 15,
		treatmentSlotMinutes: 20,
		history,
		treatmentSchedule: [],
		treatmentStartTime,
		exitedEarly: false,
	}
}

const patientA = makePatient(
	'P-001',
	0,
	[makeRecord('referral', 0, 2, 4), makeRecord('consult', 4, 6, 8)],
	8
)
const patientB = makePatient(
	'P-002',
	1,
	[makeRecord('referral', 1, 4, 6), makeRecord('consult', 6, 6.5, 7)],
	7
)

describe('computePlaybackFrame', () => {
	it('hides patients before arrival', () => {
		const frame = computePlaybackFrame([patientA, patientB], 0.5)

		expect(frame.activePatients.map((p) => p.patientId)).toEqual(['P-001'])
		expect(frame.arrivedCount).toBe(1)
		expect(frame.wipCount).toBe(1)
	})

	it('stacks queued patients in FIFO order', () => {
		const frame = computePlaybackFrame([patientA, patientB], 1.5)

		const a = frame.activePatients.find((p) => p.patientId === 'P-001')
		const b = frame.activePatients.find((p) => p.patientId === 'P-002')
		expect(a).toMatchObject({ stageId: 'referral', phase: 'queued', slotIndex: 0 })
		expect(b).toMatchObject({ stageId: 'referral', phase: 'queued', slotIndex: 1 })
		expect(frame.stageOccupancy.referral).toEqual({ queued: 2, inService: 0 })
	})

	it('moves a patient into service while later arrivals keep queueing', () => {
		const frame = computePlaybackFrame([patientA, patientB], 3)

		const a = frame.activePatients.find((p) => p.patientId === 'P-001')
		const b = frame.activePatients.find((p) => p.patientId === 'P-002')
		expect(a).toMatchObject({ stageId: 'referral', phase: 'inService', slotIndex: 0 })
		expect(b).toMatchObject({ stageId: 'referral', phase: 'queued', slotIndex: 0 })
		expect(frame.stageOccupancy.referral).toEqual({ queued: 1, inService: 1 })
	})

	it('advances patients through stages independently', () => {
		const frame = computePlaybackFrame([patientA, patientB], 5)

		const a = frame.activePatients.find((p) => p.patientId === 'P-001')
		const b = frame.activePatients.find((p) => p.patientId === 'P-002')
		expect(a).toMatchObject({ stageId: 'consult', phase: 'queued' })
		expect(b).toMatchObject({ stageId: 'referral', phase: 'inService' })
	})

	it('removes finished patients and counts starts', () => {
		const frame = computePlaybackFrame([patientA, patientB], 10)

		expect(frame.activePatients).toEqual([])
		expect(frame.startedCount).toBe(2)
		expect(frame.wipCount).toBe(0)
	})

	it('flags overdue work', () => {
		const overduePatient = makePatient('P-009', 0, [makeRecord('referral', 0, 1, 6, 2)])
		const frame = computePlaybackFrame([overduePatient], 3)

		expect(frame.activePatients[0]?.overdue).toBe(true)
	})

	it('stays internally consistent on a full simulated run', () => {
		const result = runSimulation(cloneScenario(defaultScenario))
		const frame = computePlaybackFrame(result.patients, result.horizonHours / 2)

		expect(frame.arrivedCount).toBeGreaterThan(0)
		expect(frame.wipCount).toBeGreaterThanOrEqual(0)
		expect(frame.startedCount).toBeLessThanOrEqual(frame.arrivedCount)

		const occupancyTotal = Object.values(frame.stageOccupancy).reduce(
			(sum, occupancy) => sum + occupancy.queued + occupancy.inService,
			0
		)
		expect(occupancyTotal).toBe(frame.activePatients.length)

		for (const [stageId, occupancy] of Object.entries(frame.stageOccupancy)) {
			const queuedSlots = frame.activePatients
				.filter((p) => p.stageId === stageId && p.phase === 'queued')
				.map((p) => p.slotIndex)
				.sort((a, b) => a - b)
			expect(queuedSlots).toEqual(Array.from({ length: occupancy.queued }, (_, index) => index))
		}
	})
})
