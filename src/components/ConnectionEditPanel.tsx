import classNames from 'classnames'
import { useEditor, useValue } from 'tldraw'
import { ConnectionShape } from '../connection/ConnectionShapeUtil'
import { COMPLEXITY_LEVELS, ComplexityLevel } from '../model/types'
import { COMPLEXITY_CHIP_LABELS } from '../nodes/types/shared'

/**
 * Floating panel for editing the selected connection: how open the path is
 * (routing weight) and which patient complexities may take it.
 */
export function ConnectionEditPanel() {
	const editor = useEditor()
	const connection = useValue(
		'selected connection',
		() => {
			const shapes = editor.getSelectedShapes()
			if (shapes.length !== 1) return null
			const shape = shapes[0]
			return editor.isShapeOfType<ConnectionShape>(shape, 'connection') ? shape : null
		},
		[editor]
	)

	if (!connection) {
		return null
	}

	const { openFraction, allowedComplexities } = connection.props
	const effective = allowedComplexities.length === 0 ? COMPLEXITY_LEVELS : allowedComplexities

	const updateProps = (props: Partial<ConnectionShape['props']>) => {
		editor.updateShape({ id: connection.id, type: 'connection', props })
	}

	const toggleComplexity = (complexity: ComplexityLevel) => {
		let next = effective.includes(complexity)
			? effective.filter((value) => value !== complexity)
			: [...effective, complexity]

		if (next.length === 0 || next.length === COMPLEXITY_LEVELS.length) {
			next = []
		}

		updateProps({ allowedComplexities: next })
	}

	return (
		<div className="ConnectionEditPanel" onPointerDown={(event) => event.stopPropagation()}>
			<div className="ConnectionEditPanel-row">
				<span className="ConnectionEditPanel-label">Path open</span>
				<input
					type="range"
					min={0}
					max={100}
					step={5}
					value={Math.round(openFraction * 100)}
					onChange={(event) => updateProps({ openFraction: Number(event.target.value) / 100 })}
				/>
				<strong>{Math.round(openFraction * 100)}%</strong>
			</div>
			<div className="ConnectionEditPanel-row">
				<span className="ConnectionEditPanel-label">Allowed</span>
				<div className="ConnectionEditPanel-chips">
					{COMPLEXITY_LEVELS.map((complexity) => (
						<button
							key={complexity}
							type="button"
							className={classNames('ComplexityChip', {
								ComplexityChip_active: effective.includes(complexity),
							})}
							onClick={() => toggleComplexity(complexity)}
						>
							{COMPLEXITY_CHIP_LABELS[complexity]}
						</button>
					))}
				</div>
			</div>
			<p className="ConnectionEditPanel-hint">
				Patients leaving a stage pick among open paths proportionally to their % open — a 50%
				path gets half the flow of a 100% path.
			</p>
		</div>
	)
}
