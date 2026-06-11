import { T, useEditor } from 'tldraw'
import { NODE_HEADER_HEIGHT_PX, NODE_WIDTH_PX } from '../../constants'
import { ShapePort } from '../../ports/Port'
import { NodeShape } from '../NodeShapeUtil'
import {
	CONFIG_ROW_HEIGHT_PX,
	ConfigNumberRow,
	NodeComponentProps,
	NodeDefinition,
	updateNode,
} from './shared'

export type StartNode = T.TypeOf<typeof StartNode>
export const StartNode = T.object({
	type: T.literal('start'),
	arrivalsPerDay: T.number,
})

const CIRCLE_AREA_HEIGHT_PX = 96

export class StartNodeDefinition extends NodeDefinition<StartNode> {
	static type = 'start' as const
	static validator = StartNode
	title = 'Patient Arrivals'
	icon = (
		<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5">
			<circle cx="9" cy="9" r="6.5" />
			<path d="M7 9h4M9.5 7l2 2-2 2" strokeLinecap="round" strokeLinejoin="round" />
		</svg>
	)

	getDefault(): StartNode {
		return {
			type: 'start',
			arrivalsPerDay: 8,
		}
	}

	getBodyHeightPx(_shape: NodeShape, _node: StartNode) {
		return CIRCLE_AREA_HEIGHT_PX + CONFIG_ROW_HEIGHT_PX
	}

	getPorts(_shape: NodeShape, _node: StartNode): Record<string, ShapePort> {
		return {
			output: { id: 'output', x: NODE_WIDTH_PX, y: NODE_HEADER_HEIGHT_PX / 2, terminal: 'start' },
		}
	}

	Component = StartNodeComponent
}

export function StartNodeComponent({ shape, node }: NodeComponentProps<StartNode>) {
	const editor = useEditor()

	return (
		<>
			<div className="StartNode-circleArea">
				<div className="StartNode-circle">
					<span>{node.arrivalsPerDay}</span>
					<small>pt / day</small>
				</div>
			</div>
			<ConfigNumberRow
				label="Arrivals / day"
				value={node.arrivalsPerDay}
				min={0.1}
				step={0.5}
				onChange={(value) =>
					updateNode<StartNode>(editor, shape, (current) => ({
						...current,
						arrivalsPerDay: Math.max(0.1, value),
					}))
				}
			/>
		</>
	)
}
