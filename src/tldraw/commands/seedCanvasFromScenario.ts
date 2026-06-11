import { createShapeId, Editor, TLShapeId } from 'tldraw'
import { createOrUpdateConnectionBinding } from '../../connection/ConnectionBindingUtil'
import { getNextConnectionIndex } from '../../connection/keepConnectionsAtBottom'
import { ScenarioConfig, StageDefinition } from '../../model/types'
import { NodeType } from '../../nodes/nodeTypes'
import { seedNodePosition } from '../layout'

function nodeTypeForStage(scenario: ScenarioConfig, stage: StageDefinition): NodeType {
	switch (stage.kind) {
		case 'start':
			return {
				type: 'start',
				arrivalsPerDay: scenario.arrivalRatePerDay,
			}
		case 'treatment':
			return {
				type: 'treatment',
				name: stage.label,
				unitCount: stage.unitCount,
				fte: stage.fte,
				hoursPerDay: stage.hoursPerDay,
				dueDateHours: stage.dueDateHours,
				allowedComplexities: stage.allowedComplexities,
			}
		default:
			return {
				type: 'stage',
				name: stage.label,
				serviceHours: stage.serviceHours,
				scaleByComplexity: stage.scaleByComplexity,
				unitCount: stage.unitCount,
				fte: stage.fte,
				hoursPerDay: stage.hoursPerDay,
				dueDateHours: stage.dueDateHours,
				allowedComplexities: stage.allowedComplexities,
			}
	}
}

/**
 * Lay out the scenario's workflow graph as editable node and connection
 * shapes. Only used when the canvas is empty; afterwards the canvas is the
 * source of truth for the graph.
 */
export function seedCanvasFromScenario(editor: Editor, scenario: ScenarioConfig): void {
	const stageShapeIds = new Map<string, TLShapeId>()

	editor.run(() => {
		scenario.graph.stages.forEach((stage, index) => {
			const shapeId = createShapeId(`seed-${stage.id}`)
			stageShapeIds.set(stage.id, shapeId)
			const position = seedNodePosition(index)

			editor.createShape({
				id: shapeId,
				type: 'node',
				x: position.x,
				y: position.y,
				props: { node: nodeTypeForStage(scenario, stage) },
			})
		})

		for (const path of scenario.graph.paths) {
			const fromId = stageShapeIds.get(path.fromStageId)
			const toId = stageShapeIds.get(path.toStageId)
			if (!fromId || !toId) {
				continue
			}

			const connectionId = createShapeId(`seed-path-${path.id}`)
			editor.createShape({
				id: connectionId,
				type: 'connection',
				index: getNextConnectionIndex(editor),
				props: {
					openFraction: path.openFraction,
					allowedComplexities: path.allowedComplexities,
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
	})
}
