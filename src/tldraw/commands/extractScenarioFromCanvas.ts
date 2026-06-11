import { Editor } from 'tldraw'
import { getConnectionBindings } from '../../connection/ConnectionBindingUtil'
import { ConnectionShape } from '../../connection/ConnectionShapeUtil'
import {
	PathDefinition,
	ScenarioConfig,
	StageDefinition,
	WorkflowGraph,
} from '../../model/types'
import { NodeShape } from '../../nodes/NodeShapeUtil'

export interface ExtractedScenario {
	scenario: ScenarioConfig
	issues: string[]
}

function stageFromNodeShape(shape: NodeShape): StageDefinition {
	const node = shape.props.node

	switch (node.type) {
		case 'start':
			return {
				id: shape.id,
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
			}
		case 'treatment':
			return {
				id: shape.id,
				kind: 'treatment',
				label: node.name,
				serviceHours: 0,
				scaleByComplexity: false,
				unitCount: node.unitCount,
				fte: node.fte,
				hoursPerDay: node.hoursPerDay,
				calendar: 'businessDays',
				dueDateHours: node.dueDateHours,
				allowedComplexities: node.allowedComplexities,
			}
		default:
			return {
				id: shape.id,
				kind: 'stage',
				label: node.name,
				serviceHours: node.serviceHours,
				scaleByComplexity: node.scaleByComplexity,
				unitCount: node.unitCount,
				fte: node.fte,
				hoursPerDay: node.hoursPerDay,
				calendar: 'businessDays',
				dueDateHours: node.dueDateHours,
				allowedComplexities: node.allowedComplexities,
			}
	}
}

/**
 * Read the workflow graph out of the canvas. Node shapes become stages (the
 * shape id is the stage id) and fully-bound connections become paths.
 */
export function extractScenarioFromCanvas(
	editor: Editor,
	base: ScenarioConfig
): ExtractedScenario {
	const issues: string[] = []
	const stages: StageDefinition[] = []
	const paths: PathDefinition[] = []
	let arrivalRatePerDay = base.arrivalRatePerDay

	for (const shape of editor.getCurrentPageShapes()) {
		if (editor.isShapeOfType<NodeShape>(shape, 'node')) {
			stages.push(stageFromNodeShape(shape))
			if (shape.props.node.type === 'start') {
				arrivalRatePerDay = shape.props.node.arrivalsPerDay
			}
		} else if (editor.isShapeOfType<ConnectionShape>(shape, 'connection')) {
			const bindings = getConnectionBindings(editor, shape)
			if (!bindings.start || !bindings.end) {
				continue
			}

			paths.push({
				id: shape.id,
				fromStageId: bindings.start.toId,
				toStageId: bindings.end.toId,
				openFraction: shape.props.openFraction,
				allowedComplexities: shape.props.allowedComplexities,
			})
		}
	}

	const startStages = stages.filter((stage) => stage.kind === 'start')
	if (startStages.length === 0) {
		issues.push('Add a Patient Arrivals node so patients have somewhere to enter.')
	} else if (startStages.length > 1) {
		issues.push('Multiple Patient Arrivals nodes found; only the first is used.')
	}

	if (startStages.length > 0) {
		const startId = startStages[0].id
		if (!paths.some((path) => path.fromStageId === startId && path.openFraction > 0)) {
			issues.push('Connect the Patient Arrivals node to a stage with an open path.')
		}
	}

	if (!stages.some((stage) => stage.kind === 'treatment')) {
		issues.push('No Treatment node found: patients will never reach treatment start.')
	}

	const graph: WorkflowGraph = { stages, paths }

	return {
		scenario: {
			...base,
			arrivalRatePerDay,
			graph,
		},
		issues,
	}
}
