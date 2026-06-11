import { T, useEditor } from 'tldraw'
import { ComplexityLevel } from '../../model/types'
import { NODE_HEADER_HEIGHT_PX } from '../../constants'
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
	updateNode,
} from './shared'

export type TreatmentNode = T.TypeOf<typeof TreatmentNode>
export const TreatmentNode = T.object({
	type: T.literal('treatment'),
	name: T.string,
	unitCount: T.number,
	fte: T.number,
	hoursPerDay: T.number,
	dueDateHours: T.number,
	allowedComplexities: complexityArrayValidator,
})

const CONFIG_ROWS = 5

export class TreatmentNodeDefinition extends NodeDefinition<TreatmentNode> {
	static type = 'treatment' as const
	static validator = TreatmentNode
	title = 'Treatment (Linacs)'
	icon = (
		<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5">
			<rect x="3" y="2.5" width="12" height="5" rx="1.5" />
			<path d="M9 7.5v3M5.5 13.5h7M9 10.5l-3.5 3M9 10.5l3.5 3" strokeLinecap="round" />
		</svg>
	)

	getDefault(): TreatmentNode {
		return {
			type: 'treatment',
			name: 'Treatment (Linacs)',
			unitCount: 5,
			fte: 1,
			hoursPerDay: 8,
			dueDateHours: 120,
			allowedComplexities: [],
		}
	}

	getBodyHeightPx(_shape: NodeShape, _node: TreatmentNode) {
		return CONFIG_ROWS * CONFIG_ROW_HEIGHT_PX + CHIP_ROW_HEIGHT_PX
	}

	getPorts(_shape: NodeShape, _node: TreatmentNode): Record<string, ShapePort> {
		return {
			input: { id: 'input', x: 0, y: NODE_HEADER_HEIGHT_PX / 2, terminal: 'end' },
		}
	}

	Component = TreatmentNodeComponent
}

export function TreatmentNodeComponent({ shape, node }: NodeComponentProps<TreatmentNode>) {
	const editor = useEditor()
	const set = <K extends keyof TreatmentNode>(key: K, value: TreatmentNode[K]) =>
		updateNode<TreatmentNode>(editor, shape, (current) => ({ ...current, [key]: value }))

	return (
		<>
			<ConfigTextRow label="Name" value={node.name} onChange={(value) => set('name', value)} />
			<ConfigNumberRow
				label="Linacs"
				value={node.unitCount}
				min={1}
				step={1}
				onChange={(value) => set('unitCount', Math.max(1, Math.round(value)))}
			/>
			<ConfigNumberRow
				label="FTE / linac"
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
				label="Start due (h)"
				value={node.dueDateHours}
				min={0}
				step={1}
				onChange={(value) => set('dueDateHours', Math.max(0, value))}
			/>
			<ComplexityChipsRow
				allowed={node.allowedComplexities as ComplexityLevel[]}
				onChange={(allowed) => set('allowedComplexities', allowed)}
			/>
		</>
	)
}
