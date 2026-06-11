import { Circle2d, HTMLContainer, RecordProps, ShapeUtil, T, TLShape } from 'tldraw'
import { ComplexityLevel } from '../../model/types'

export const PATIENT_TOKEN_TYPE = 'patient-token'
export const TOKEN_SIZE = 26

export const COMPLEXITY_COLORS: Record<ComplexityLevel, string> = {
	simple2D3D: '#5ab552',
	standardIMRT: '#0a9396',
	complexIMRT: '#ee9b00',
	sbrt: '#ca6702',
	srs: '#ae2012',
}

declare module 'tldraw' {
	export interface TLGlobalShapePropsMap {
		[PATIENT_TOKEN_TYPE]: {
			patientId: string
			complexity: ComplexityLevel
			phase: 'queued' | 'inService'
			overdue: boolean
			tooltip: string
		}
	}
}

export type PatientTokenShape = TLShape<typeof PATIENT_TOKEN_TYPE>

export class PatientTokenShapeUtil extends ShapeUtil<PatientTokenShape> {
	static override type = PATIENT_TOKEN_TYPE
	static override props: RecordProps<PatientTokenShape> = {
		patientId: T.string,
		complexity: T.literalEnum('simple2D3D', 'standardIMRT', 'complexIMRT', 'sbrt', 'srs'),
		phase: T.literalEnum('queued', 'inService'),
		overdue: T.boolean,
		tooltip: T.string,
	}

	getDefaultProps(): PatientTokenShape['props'] {
		return {
			patientId: '',
			complexity: 'standardIMRT',
			phase: 'queued',
			overdue: false,
			tooltip: '',
		}
	}

	override canEdit(_shape: PatientTokenShape) {
		return false
	}
	override canResize(_shape: PatientTokenShape) {
		return false
	}
	override hideResizeHandles(_shape: PatientTokenShape) {
		return true
	}
	override hideRotateHandle(_shape: PatientTokenShape) {
		return true
	}
	override hideSelectionBoundsBg(_shape: PatientTokenShape) {
		return true
	}
	override hideSelectionBoundsFg(_shape: PatientTokenShape) {
		return true
	}

	getGeometry(_shape: PatientTokenShape) {
		return new Circle2d({ radius: TOKEN_SIZE / 2, isFilled: true })
	}

	component(shape: PatientTokenShape) {
		const { patientId, complexity, phase, overdue, tooltip } = shape.props

		return (
			<HTMLContainer>
				<div
					className={`patient-token-shape patient-token-shape_${phase} ${
						overdue ? 'patient-token-shape_overdue' : ''
					}`}
					style={{ background: COMPLEXITY_COLORS[complexity] }}
					title={tooltip}
				>
					<span>{patientId.slice(-2)}</span>
				</div>
			</HTMLContainer>
		)
	}

	getIndicatorPath(_shape: PatientTokenShape) {
		const path = new Path2D()
		path.arc(TOKEN_SIZE / 2, TOKEN_SIZE / 2, TOKEN_SIZE / 2, 0, Math.PI * 2)
		return path
	}
}
