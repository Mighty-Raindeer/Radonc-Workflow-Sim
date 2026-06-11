import { ComplexityLevel, DiseaseSite, Patient } from '../model/types'

export type PatientPhase = 'queued' | 'inService'

export interface PatientFrameState {
	patientId: string
	complexity: ComplexityLevel
	diseaseSite: DiseaseSite
	stageId: string
	phase: PatientPhase
	slotIndex: number
	overdue: boolean
}

export interface StageOccupancy {
	queued: number
	inService: number
}

export interface PlaybackFrame {
	hour: number
	activePatients: PatientFrameState[]
	stageOccupancy: Record<string, StageOccupancy>
	arrivedCount: number
	startedCount: number
	wipCount: number
}

interface PendingState {
	patient: Patient
	stageId: string
	phase: PatientPhase
	orderKey: number
	overdue: boolean
}

/**
 * Computes the animation state of every patient at a playback hour from the
 * recorded simulation history. Pure and renderer-agnostic: positions are
 * resolved later by the canvas layer from (stepId, phase, slotIndex).
 */
export function computePlaybackFrame(patients: Patient[], hour: number): PlaybackFrame {
	const pending: PendingState[] = []
	let arrivedCount = 0
	let startedCount = 0
	let doneCount = 0

	for (const patient of patients) {
		if (hour < patient.arrivalTime) {
			continue
		}

		arrivedCount += 1
		if (patient.treatmentStartTime !== undefined && hour >= patient.treatmentStartTime) {
			startedCount += 1
		}

		const record = patient.history.find((step) => hour < step.completedAt)
		if (!record) {
			doneCount += 1
			continue
		}

		const phase: PatientPhase = hour < record.startedAt ? 'queued' : 'inService'
		pending.push({
			patient,
			stageId: record.stageId,
			phase,
			orderKey: phase === 'queued' ? record.queueEnteredAt : record.startedAt,
			overdue: hour > record.dueAt,
		})
	}

	pending.sort(
		(a, b) => a.orderKey - b.orderKey || a.patient.id.localeCompare(b.patient.id)
	)

	const slotCounters = new Map<string, number>()
	const stageOccupancy: Record<string, StageOccupancy> = {}
	const activePatients: PatientFrameState[] = []

	for (const entry of pending) {
		const slotKey = `${entry.stageId}:${entry.phase}`
		const slotIndex = slotCounters.get(slotKey) ?? 0
		slotCounters.set(slotKey, slotIndex + 1)

		const occupancy = (stageOccupancy[entry.stageId] ??= { queued: 0, inService: 0 })
		occupancy[entry.phase === 'queued' ? 'queued' : 'inService'] += 1

		activePatients.push({
			patientId: entry.patient.id,
			complexity: entry.patient.planComplexity,
			diseaseSite: entry.patient.diseaseSite,
			stageId: entry.stageId,
			phase: entry.phase,
			slotIndex,
			overdue: entry.overdue,
		})
	}

	return {
		hour,
		activePatients,
		stageOccupancy,
		arrivedCount,
		startedCount,
		wipCount: arrivedCount - doneCount,
	}
}
