import { createShapeId, Editor, TLShapeId } from 'tldraw'
import { createOrUpdateConnectionBinding, getConnectionBindings } from '../../connection/ConnectionBindingUtil'
import { ConnectionShape } from '../../connection/ConnectionShapeUtil'
import { getNextConnectionIndex } from '../../connection/keepConnectionsAtBottom'
import { ComplexityLevel } from '../../model/types'
import { NodeShape } from '../../nodes/NodeShapeUtil'
import { NodeType } from '../../nodes/nodeTypes'
import { PATIENT_TOKEN_TYPE } from '../shapes/PatientTokenShape'
import { seedCanvasFromScenario } from './seedCanvasFromScenario'

export const LAYOUT_FORMAT = 'radonc-workflow-layout'
export const LAYOUT_VERSION = 1

export interface SavedLayout {
	format: typeof LAYOUT_FORMAT
	version: number
	savedAt: string
	simulationLengthDays: number
	seed: number
	nodes: Array<{ key: string; x: number; y: number; node: NodeType }>
	paths: Array<{
		fromKey: string
		toKey: string
		openFraction: number
		allowedComplexities: ComplexityLevel[]
	}>
}

/**
 * Serialize the canvas workflow (nodes, positions, paths) plus run settings
 * into a shareable JSON document.
 */
export function serializeLayout(
	editor: Editor,
	settings: { simulationLengthDays: number; seed: number }
): SavedLayout {
	const nodes: SavedLayout['nodes'] = []
	const keyByShapeId = new Map<TLShapeId, string>()

	for (const shape of editor.getCurrentPageShapes()) {
		if (editor.isShapeOfType<NodeShape>(shape, 'node')) {
			const key = `n${nodes.length}`
			keyByShapeId.set(shape.id, key)
			nodes.push({ key, x: shape.x, y: shape.y, node: shape.props.node })
		}
	}

	const paths: SavedLayout['paths'] = []
	for (const shape of editor.getCurrentPageShapes()) {
		if (!editor.isShapeOfType<ConnectionShape>(shape, 'connection')) {
			continue
		}

		const bindings = getConnectionBindings(editor, shape)
		const fromKey = bindings.start && keyByShapeId.get(bindings.start.toId)
		const toKey = bindings.end && keyByShapeId.get(bindings.end.toId)
		if (!fromKey || !toKey) {
			continue
		}

		paths.push({
			fromKey,
			toKey,
			openFraction: shape.props.openFraction,
			allowedComplexities: shape.props.allowedComplexities,
		})
	}

	return {
		format: LAYOUT_FORMAT,
		version: LAYOUT_VERSION,
		savedAt: new Date().toISOString(),
		simulationLengthDays: settings.simulationLengthDays,
		seed: settings.seed,
		nodes,
		paths,
	}
}

/**
 * Parse and validate a saved layout document. Throws with a readable message
 * when the file isn't a layout or contains invalid nodes.
 */
export function parseLayout(text: string): SavedLayout {
	let raw: unknown
	try {
		raw = JSON.parse(text)
	} catch {
		throw new Error('That file is not valid JSON.')
	}

	const layout = raw as Partial<SavedLayout>
	if (layout?.format !== LAYOUT_FORMAT) {
		throw new Error('That file is not a saved workflow layout.')
	}
	if (layout.version !== LAYOUT_VERSION) {
		throw new Error(`Unsupported layout version ${layout.version}.`)
	}
	if (!Array.isArray(layout.nodes) || !Array.isArray(layout.paths)) {
		throw new Error('The layout file is missing nodes or paths.')
	}

	for (const entry of layout.nodes) {
		if (typeof entry?.key !== 'string' || typeof entry.x !== 'number' || typeof entry.y !== 'number') {
			throw new Error('A node entry in the layout file is malformed.')
		}
		// Throws with a validation message if the node props don't match any node type.
		NodeType.validate(entry.node)
	}

	const keys = new Set(layout.nodes.map((entry) => entry.key))
	for (const path of layout.paths) {
		if (!keys.has(path?.fromKey) || !keys.has(path?.toKey)) {
			throw new Error('A path in the layout file references a missing node.')
		}
		if (typeof path.openFraction !== 'number') {
			throw new Error('A path in the layout file is missing its % open value.')
		}
	}

	return layout as SavedLayout
}

/** Remove all workflow and playback shapes, then reseed the default workflow. */
export function resetCanvasToScenario(
	editor: Editor,
	scenario: Parameters<typeof seedCanvasFromScenario>[1]
): void {
	editor.run(
		() => {
			const overflowIdPrefix = createShapeId('overflow-').toString()
			const toDelete = editor
				.getCurrentPageShapes()
				.filter(
					(shape) =>
						shape.type === 'node' ||
						shape.type === 'connection' ||
						shape.type === PATIENT_TOKEN_TYPE ||
						(shape.type === 'text' && shape.id.startsWith(overflowIdPrefix))
				)
				.map((shape) => shape.id)

			if (toDelete.length > 0) {
				editor.deleteShapes(toDelete)
			}

			seedCanvasFromScenario(editor, scenario)
		},
		{ ignoreShapeLock: true }
	)
}

/**
 * Replace the canvas workflow with a saved layout: removes existing nodes,
 * connections, and playback shapes, then recreates the saved graph.
 */
export function applyLayout(editor: Editor, layout: SavedLayout): void {
	editor.run(
		() => {
			const overflowIdPrefix = createShapeId('overflow-').toString()
			const toDelete = editor
				.getCurrentPageShapes()
				.filter(
					(shape) =>
						shape.type === 'node' ||
						shape.type === 'connection' ||
						shape.type === PATIENT_TOKEN_TYPE ||
						(shape.type === 'text' && shape.id.startsWith(overflowIdPrefix))
				)
				.map((shape) => shape.id)

			if (toDelete.length > 0) {
				editor.deleteShapes(toDelete)
			}

			const shapeIdByKey = new Map<string, TLShapeId>()
			for (const entry of layout.nodes) {
				const shapeId = createShapeId()
				shapeIdByKey.set(entry.key, shapeId)
				editor.createShape({
					id: shapeId,
					type: 'node',
					x: entry.x,
					y: entry.y,
					props: { node: entry.node },
				})
			}

			for (const path of layout.paths) {
				const fromId = shapeIdByKey.get(path.fromKey)
				const toId = shapeIdByKey.get(path.toKey)
				if (!fromId || !toId) {
					continue
				}

				const connectionId = createShapeId()
				editor.createShape({
					id: connectionId,
					type: 'connection',
					index: getNextConnectionIndex(editor),
					props: {
						openFraction: path.openFraction,
						allowedComplexities: path.allowedComplexities ?? [],
					},
				})
				createOrUpdateConnectionBinding(editor, connectionId, fromId, {
					portId: 'output',
					terminal: 'start',
				})
				createOrUpdateConnectionBinding(editor, connectionId, toId, {
					portId: 'input',
					terminal: 'end',
				})
			}

			editor.selectNone()
			editor.zoomToFit()
		},
		{ ignoreShapeLock: true }
	)
}
