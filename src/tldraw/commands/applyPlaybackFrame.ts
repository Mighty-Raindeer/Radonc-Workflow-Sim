import { Editor, TLShapeId, TLShapePartial, createShapeId, toRichText } from 'tldraw'
import { PlaybackFrame } from '../../analysis/playbackFrames'
import { NODE_HEADER_HEIGHT_PX, NODE_WIDTH_PX } from '../../constants'
import { PATIENT_TOKEN_TYPE, PatientTokenShape, TOKEN_SIZE } from '../shapes/PatientTokenShape'

/** Time constant for exponential easing: tokens cover ~63% of the remaining distance per EASING_TAU seconds. */
const EASING_TAU_SECONDS = 0.16
const SETTLE_DISTANCE = 0.25
const TOKEN_SPACING = 28
const SERVICE_SPACING = 25
const QUEUE_DISPLAY_CAP = 7
const SERVICE_DISPLAY_CAP = 8

interface DesiredToken {
	x: number
	y: number
	spawn: { x: number; y: number }
	props: PatientTokenShape['props']
}

/**
 * Projects a playback frame onto the canvas: creates, eases, and removes
 * patient token shapes plus per-stage "+N" overflow labels. Positions come
 * from the live node shapes, so tokens follow nodes when the user moves them.
 * Mutations skip undo history so playback never pollutes user undo.
 */
export function applyPlaybackFrame(
	editor: Editor,
	frame: PlaybackFrame,
	startStageId: string | null,
	easedPositions: Map<string, { x: number; y: number }>,
	options: { dtSeconds: number; snap: boolean }
): void {
	const { snap } = options
	// Frame-rate independent easing: same feel at 30fps and 144fps.
	const easeAlpha = snap ? 1 : 1 - Math.exp(-options.dtSeconds / EASING_TAU_SECONDS)
	const nodePositions = new Map<string, { x: number; y: number }>()
	const getNodePosition = (stageId: string) => {
		const cached = nodePositions.get(stageId)
		if (cached) return cached
		const shape = editor.getShape(stageId as TLShapeId)
		if (!shape) return null
		const position = { x: shape.x, y: shape.y }
		nodePositions.set(stageId, position)
		return position
	}

	const startNode = startStageId ? getNodePosition(startStageId) : null
	const spawnPoint = startNode
		? { x: startNode.x + NODE_WIDTH_PX / 2 - TOKEN_SIZE / 2, y: startNode.y + 90 }
		: { x: 0, y: 0 }

	const desiredTokens = new Map<string, DesiredToken>()

	for (const patient of frame.activePatients) {
		const cap = patient.phase === 'queued' ? QUEUE_DISPLAY_CAP : SERVICE_DISPLAY_CAP
		if (patient.slotIndex >= cap) {
			continue
		}

		const node = getNodePosition(patient.stageId)
		if (!node) {
			continue
		}

		const slot =
			patient.phase === 'queued'
				? {
						x: node.x + 6 + patient.slotIndex * TOKEN_SPACING,
						y: node.y - 36,
					}
				: {
						x: node.x + 8 + patient.slotIndex * SERVICE_SPACING,
						y: node.y + NODE_HEADER_HEIGHT_PX + 8,
					}

		desiredTokens.set(`token-${patient.patientId}`, {
			x: slot.x,
			y: slot.y,
			spawn: spawnPoint,
			props: {
				patientId: patient.patientId,
				complexity: patient.complexity,
				phase: patient.phase,
				overdue: patient.overdue,
				tooltip: `${patient.patientId} • ${patient.complexity} • ${patient.diseaseSite}`,
			},
		})
	}

	const desiredOverflow = new Map<string, { x: number; y: number; label: string }>()
	for (const [stageId, occupancy] of Object.entries(frame.stageOccupancy)) {
		const hidden =
			Math.max(0, occupancy.queued - QUEUE_DISPLAY_CAP) +
			Math.max(0, occupancy.inService - SERVICE_DISPLAY_CAP)
		if (hidden <= 0) {
			continue
		}

		const node = getNodePosition(stageId)
		if (!node) {
			continue
		}

		desiredOverflow.set(`overflow-${stageId}`, {
			x: node.x + NODE_WIDTH_PX + 8,
			y: node.y - 36,
			label: `+${hidden}`,
		})
	}

	const existingTokens = new Map<
		TLShapeId,
		{ x: number; y: number; props: PatientTokenShape['props'] }
	>()
	const existingOverflow = new Set<TLShapeId>()
	const overflowIdPrefix = createShapeId('overflow-').toString()

	for (const shape of editor.getCurrentPageShapes()) {
		if (shape.type === PATIENT_TOKEN_TYPE) {
			const token = shape as PatientTokenShape
			existingTokens.set(shape.id, { x: shape.x, y: shape.y, props: token.props })
		} else if (shape.type === 'text' && shape.id.startsWith(overflowIdPrefix)) {
			existingOverflow.add(shape.id)
		}
	}

	const creates: TLShapePartial[] = []
	const updates: TLShapePartial[] = []
	const deletes: TLShapeId[] = []

	for (const [key, desired] of desiredTokens) {
		const shapeId = createShapeId(key)
		const existing = existingTokens.get(shapeId)

		if (!existing) {
			const spawnAt = snap ? { x: desired.x, y: desired.y } : desired.spawn
			easedPositions.set(shapeId, spawnAt)
			creates.push({
				id: shapeId,
				type: PATIENT_TOKEN_TYPE,
				x: spawnAt.x,
				y: spawnAt.y,
				isLocked: true,
				props: desired.props,
			})
			continue
		}

		const eased = easedPositions.get(shapeId) ?? { x: existing.x, y: existing.y }
		const next = {
			x: eased.x + (desired.x - eased.x) * easeAlpha,
			y: eased.y + (desired.y - eased.y) * easeAlpha,
		}

		if (Math.abs(desired.x - next.x) < SETTLE_DISTANCE && Math.abs(desired.y - next.y) < SETTLE_DISTANCE) {
			next.x = desired.x
			next.y = desired.y
		}

		easedPositions.set(shapeId, next)

		// Skip the store write entirely when the token is settled and unchanged —
		// most tokens are stationary most of the time.
		const moved =
			Math.abs(next.x - existing.x) > 0.01 || Math.abs(next.y - existing.y) > 0.01
		const propsChanged =
			existing.props.phase !== desired.props.phase ||
			existing.props.overdue !== desired.props.overdue ||
			existing.props.patientId !== desired.props.patientId ||
			existing.props.complexity !== desired.props.complexity

		if (!moved && !propsChanged) {
			continue
		}

		updates.push({
			id: shapeId,
			type: PATIENT_TOKEN_TYPE,
			x: next.x,
			y: next.y,
			props: propsChanged ? desired.props : undefined,
		})
	}

	for (const shapeId of existingTokens.keys()) {
		if (!desiredTokens.has(idToKey(shapeId))) {
			deletes.push(shapeId)
			easedPositions.delete(shapeId)
		}
	}

	for (const [key, overflow] of desiredOverflow) {
		const shapeId = createShapeId(key)
		const partial: TLShapePartial = {
			id: shapeId,
			type: 'text',
			x: overflow.x,
			y: overflow.y,
			isLocked: true,
			props: {
				color: 'red',
				size: 's',
				font: 'mono',
				autoSize: true,
				richText: toRichText(overflow.label),
			},
		}

		if (existingOverflow.has(shapeId)) {
			updates.push(partial)
		} else {
			creates.push(partial)
		}
	}

	for (const shapeId of existingOverflow) {
		if (!desiredOverflow.has(idToKey(shapeId))) {
			deletes.push(shapeId)
		}
	}

	if (creates.length === 0 && updates.length === 0 && deletes.length === 0) {
		return
	}

	editor.run(
		() => {
			if (deletes.length > 0) {
				editor.deleteShapes(deletes)
			}
			if (creates.length > 0) {
				editor.createShapes(creates)
			}
			if (updates.length > 0) {
				editor.updateShapes(updates)
			}
		},
		{ history: 'ignore', ignoreShapeLock: true }
	)
}

/** Remove every playback token and overflow label from the canvas. */
export function clearPlaybackShapes(editor: Editor): void {
	const overflowIdPrefix = createShapeId('overflow-').toString()
	const ids = editor
		.getCurrentPageShapes()
		.filter(
			(shape) =>
				shape.type === PATIENT_TOKEN_TYPE ||
				(shape.type === 'text' && shape.id.startsWith(overflowIdPrefix))
		)
		.map((shape) => shape.id)

	if (ids.length > 0) {
		editor.run(() => editor.deleteShapes(ids), { history: 'ignore', ignoreShapeLock: true })
	}
}

function idToKey(shapeId: string): string {
	return shapeId.replace(/^shape:/, '')
}
