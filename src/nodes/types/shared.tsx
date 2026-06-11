import classNames from 'classnames'
import { Editor, T, TLUiIconJsx, useEditor } from 'tldraw'
import { COMPLEXITY_LEVELS, ComplexityLevel } from '../../model/types'
import { PortId, ShapePort } from '../../ports/Port'
import { NodeShape } from '../NodeShapeUtil'
import { NodeType } from '../nodeTypes'

export interface NodeComponentProps<Node extends { type: string }> {
	shape: NodeShape
	node: Node
}

export abstract class NodeDefinition<Node extends { type: string }> {
	constructor(public readonly editor: Editor) {
		const ctor = this.constructor as NodeDefinitionConstructor<Node>
		this.type = ctor.type
		this.validator = ctor.validator
	}

	readonly type: Node['type']
	readonly validator: T.Validator<Node>
	abstract readonly title: string
	abstract readonly icon: TLUiIconJsx

	abstract getDefault(): Node
	abstract getBodyHeightPx(shape: NodeShape, node: Node): number
	abstract getPorts(shape: NodeShape, node: Node): Record<string, ShapePort>
	onPortConnect(_shape: NodeShape, _node: Node, _port: PortId): void {}
	onPortDisconnect(_shape: NodeShape, _node: Node, _port: PortId): void {}
	abstract Component: React.ComponentType<NodeComponentProps<Node>>
}

export interface NodeDefinitionConstructor<Node extends { type: string }> {
	new (editor: Editor): NodeDefinition<Node>
	readonly type: Node['type']
	readonly validator: T.Validator<Node>
}

/**
 * Update the `node` prop within a node shape.
 */
export function updateNode<T extends NodeType>(
	editor: Editor,
	shape: NodeShape,
	update: (node: T) => T
) {
	editor.updateShape({
		id: shape.id,
		type: shape.type,
		props: { node: update(shape.props.node as T) },
	})
}

/**
 * A row in a node. This component just applies some styling.
 */
export function NodeRow({
	children,
	className,
	...props
}: {
	children: React.ReactNode
	className?: string
} & React.HTMLAttributes<HTMLDivElement>) {
	return (
		<div {...props} className={classNames('NodeRow', className)}>
			{children}
		</div>
	)
}

export const CONFIG_ROW_HEIGHT_PX = 30
export const CHIP_ROW_HEIGHT_PX = 36

/**
 * A compact labeled numeric input row for stage configuration.
 */
export function ConfigNumberRow({
	label,
	value,
	min,
	max,
	step,
	onChange,
}: {
	label: string
	value: number
	min?: number
	max?: number
	step?: number
	onChange: (value: number) => void
}) {
	const editor = useEditor()

	return (
		<NodeRow className="ConfigNumberRow" onPointerDown={editor.markEventAsHandled}>
			<span className="ConfigNumberRow-label">{label}</span>
			<input
				type="number"
				value={value}
				min={min}
				max={max}
				step={step ?? 1}
				onChange={(event) => {
					const next = Number(event.currentTarget.value)
					if (Number.isNaN(next)) return
					onChange(next)
				}}
				onPointerDown={(event) => event.stopPropagation()}
			/>
		</NodeRow>
	)
}

/**
 * A labeled text input row, used for stage names.
 */
export function ConfigTextRow({
	label,
	value,
	onChange,
}: {
	label: string
	value: string
	onChange: (value: string) => void
}) {
	const editor = useEditor()

	return (
		<NodeRow className="ConfigNumberRow" onPointerDown={editor.markEventAsHandled}>
			<span className="ConfigNumberRow-label">{label}</span>
			<input
				type="text"
				value={value}
				onChange={(event) => onChange(event.currentTarget.value)}
				onPointerDown={(event) => event.stopPropagation()}
			/>
		</NodeRow>
	)
}

export const COMPLEXITY_CHIP_LABELS: Record<ComplexityLevel, string> = {
	simple2D3D: '2D/3D',
	standardIMRT: 'IMRT',
	complexIMRT: 'cIMRT',
	sbrt: 'SBRT',
	srs: 'SRS',
}

/**
 * Toggle chips restricting which plan complexities are allowed. An empty list
 * means "no restriction"; toggling chips builds a partial list, and selecting
 * every chip (or none) collapses back to no restriction.
 */
export function ComplexityChipsRow({
	allowed,
	onChange,
}: {
	allowed: ComplexityLevel[]
	onChange: (allowed: ComplexityLevel[]) => void
}) {
	const editor = useEditor()
	const effective = allowed.length === 0 ? COMPLEXITY_LEVELS : allowed

	const toggle = (complexity: ComplexityLevel) => {
		let next = effective.includes(complexity)
			? effective.filter((value) => value !== complexity)
			: [...effective, complexity]

		if (next.length === 0 || next.length === COMPLEXITY_LEVELS.length) {
			next = []
		}

		onChange(next)
	}

	return (
		<NodeRow className="ComplexityChipsRow" onPointerDown={editor.markEventAsHandled}>
			{COMPLEXITY_LEVELS.map((complexity) => (
				<button
					key={complexity}
					type="button"
					className={classNames('ComplexityChip', {
						ComplexityChip_active: effective.includes(complexity),
					})}
					onPointerDown={(event) => event.stopPropagation()}
					onClick={() => toggle(complexity)}
				>
					{COMPLEXITY_CHIP_LABELS[complexity]}
				</button>
			))}
		</NodeRow>
	)
}

export const complexityArrayValidator = T.arrayOf(
	T.literalEnum('simple2D3D', 'standardIMRT', 'complexIMRT', 'sbrt', 'srs')
)
