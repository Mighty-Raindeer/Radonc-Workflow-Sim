import { T, useEditor } from 'tldraw'
import { ComplexityLevel } from '../../model/types'
import { NODE_HEADER_HEIGHT_PX, NODE_WIDTH_PX } from '../../constants'
import { ShapePort } from '../../ports/Port'
import { NodeShape } from '../NodeShapeUtil'
import {
	CHIP_ROW_HEIGHT_PX,
	ComplexityChipsRow,
	CONFIG_ROW_HEIGHT_PX,
	ConfigNumberRow,
	ConfigTextRow,
	complexityArrayValidator,
	NodeComponentProps,
	NodeDefinition,
	NodeRow,
	updateNode,
} from './shared'

export type StageNode = T.TypeOf<typeof StageNode>
export const StageNode = T.object({
	type: T.literal('stage'),
	name: T.string,
	serviceHours: T.number,
	scaleByComplexity: T.boolean,
	unitCount: T.number,
	fte: T.number,
	hoursPerDay: T.number,
	dueDateHours: T.number,
	allowedComplexities: complexityArrayValidator,
})

const CONFIG_ROWS = 7

export class StageNodeDefinition extends NodeDefinition<StageNode> {
	static type = 'stage' as const
	static validator = StageNode
	title = 'Workflow Stage'
	icon = (
		<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5">
			<rect x="2" y="4" width="14" height="10" rx="2" />
			<path d="M5.5 9h7" strokeLinecap="round" />
		</svg>
	)

	getDefault(): StageNode {
		return {
			type: 'stage',
			name: 'New Stage',
			serviceHours: 1,
			scaleByComplexity: false,
			unitCount: 1,
			fte: 1,
			hoursPerDay: 8,
			dueDateHours: 24,
			allowedComplexities: [],
		}
	}

	getBodyHeightPx(_shape: NodeShape, _node: StageNode) {
		return CONFIG_ROWS * CONFIG_ROW_HEIGHT_PX + CHIP_ROW_HEIGHT_PX
	}

	getPorts(_shape: NodeShape, _node: StageNode): Record<string, ShapePort> {
		return {
			input: { id: 'input', x: 0, y: NODE_HEADER_HEIGHT_PX / 2, terminal: 'end' },
			output: { id: 'output', x: NODE_WIDTH_PX, y: NODE_HEADER_HEIGHT_PX / 2, terminal: 'start' },
		}
	}

	Component = StageNodeComponent
}

export function StageNodeComponent({ shape, node }: NodeComponentProps<StageNode>) {
	const editor = useEditor()
	const set = <K extends keyof StageNode>(key: K, value: StageNode[K]) =>
		updateNode<StageNode>(editor, shape, (current) => ({ ...current, [key]: value }))

	return (
		<>
			<ConfigTextRow label="Name" value={node.name} onChange={(value) => set('name', value)} />
			<ConfigNumberRow
				label="Service h"
				value={node.serviceHours}
				min={0}
				step={0.25}
				onChange={(value) => set('serviceHours', Math.max(0, value))}
			/>
			<ConfigNumberRow
				label="Units"
				value={node.unitCount}
				min={1}
				step={1}
				onChange={(value) => set('unitCount', Math.max(1, Math.round(value)))}
			/>
			<ConfigNumberRow
				label="FTE / unit"
				value={node.fte}
				min={0.05}
				max={2}
				step={0.05}
				onChange={(value) => set('fte', Math.min(2, Math.max(0.05, value)))}
			/>
			<ConfigNumberRow
				label="Hours / day"
				value={node.hoursPerDay}
				min={0.5}
				max={24}
				step={0.5}
				onChange={(value) => set('hoursPerDay', Math.min(24, Math.max(0.5, value)))}
			/>
			<ConfigNumberRow
				label="Due (h)"
				value={node.dueDateHours}
				min={0}
				step={1}
				onChange={(value) => set('dueDateHours', Math.max(0, value))}
			/>
			<NodeRow className="ConfigNumberRow" onPointerDown={editor.markEventAsHandled}>
				<span className="ConfigNumberRow-label">Complexity scaling</span>
				<input
					type="checkbox"
					checked={node.scaleByComplexity}
					onChange={(event) => set('scaleByComplexity', event.currentTarget.checked)}
					onPointerDown={(event) => event.stopPropagation()}
				/>
			</NodeRow>
			<ComplexityChipsRow
				allowed={node.allowedComplexities as ComplexityLevel[]}
				onChange={(allowed) => set('allowedComplexities', allowed)}
			/>
		</>
	)
}
