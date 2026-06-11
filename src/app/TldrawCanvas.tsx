import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Editor, TLComponents, Tldraw } from 'tldraw'
import { computePlaybackFrame } from '../analysis/playbackFrames'
import { ConnectionEditPanel } from '../components/ConnectionEditPanel'
import { OnCanvasComponentPicker } from '../components/OnCanvasComponentPicker'
import { overrides, WorkflowToolbar } from '../components/WorkflowToolbar'
import { ConnectionBindingUtil } from '../connection/ConnectionBindingUtil'
import { ConnectionCenterHandleOverlayUtil } from '../connection/ConnectionCenterHandleOverlayUtil'
import { ConnectionShapeUtil } from '../connection/ConnectionShapeUtil'
import { keepConnectionsAtBottom } from '../connection/keepConnectionsAtBottom'
import { defaultScenario } from '../model/defaultScenario'
import { SimulationResult } from '../model/types'
import { NodeShapeUtil } from '../nodes/NodeShapeUtil'
import { PointingPort } from '../ports/PointingPort'
import { applyPlaybackFrame, clearPlaybackShapes } from '../tldraw/commands/applyPlaybackFrame'
import { seedCanvasFromScenario } from '../tldraw/commands/seedCanvasFromScenario'
import { PatientTokenShapeUtil } from '../tldraw/shapes/PatientTokenShape'
import { PlaybackControls } from './PlaybackControls'
import { usePlaybackClock } from './usePlaybackClock'

const shapeUtils = [NodeShapeUtil, ConnectionShapeUtil, PatientTokenShapeUtil]
const bindingUtils = [ConnectionBindingUtil]
const overlayUtils = [ConnectionCenterHandleOverlayUtil]

const components: TLComponents = {
	Toolbar: WorkflowToolbar,
	InFrontOfTheCanvas: () => (
		<>
			<OnCanvasComponentPicker />
			<ConnectionEditPanel />
		</>
	),
	StylePanel: null,
	PageMenu: null,
	MainMenu: null,
	DebugMenu: null,
	HelpMenu: null,
}

interface TldrawCanvasProps {
	result: SimulationResult | null
	onEditorMount: (editor: Editor) => void
}

export function TldrawCanvas({ result, onEditorMount }: TldrawCanvasProps) {
	const editorRef = useRef<Editor | null>(null)
	const easedPositionsRef = useRef(new Map<string, { x: number; y: number }>())
	const [editorReady, setEditorReady] = useState(false)

	const totalHours = useMemo(() => {
		if (!result) return 0
		return Math.max(
			result.horizonHours,
			...result.patients.map((patient) => patient.treatmentStartTime ?? 0)
		)
	}, [result])

	const startStageId = useMemo(
		() => result?.scenario.graph.stages.find((stage) => stage.kind === 'start')?.id ?? null,
		[result]
	)

	const resultRef = useRef(result)
	const startStageIdRef = useRef(startStageId)
	resultRef.current = result
	startStageIdRef.current = startStageId

	// Runs every animation frame from the clock's single rAF loop — no React
	// re-render in the hot path.
	const onFrame = useCallback((hour: number, dtSeconds: number, snap: boolean) => {
		const editor = editorRef.current
		const currentResult = resultRef.current
		if (!editor || !currentResult) {
			return
		}

		const frame = computePlaybackFrame(currentResult.patients, hour)
		applyPlaybackFrame(editor, frame, startStageIdRef.current, easedPositionsRef.current, {
			dtSeconds,
			snap,
		})
	}, [])

	const clock = usePlaybackClock(totalHours, result, onFrame)

	// Throttled frame for the toolbar readout (WIP / started counts).
	const uiFrame = useMemo(
		() => (result ? computePlaybackFrame(result.patients, clock.hour) : null),
		[result, clock.hour]
	)

	// New result: forget eased token positions so tokens respawn cleanly; no
	// result: remove any leftover playback shapes.
	useEffect(() => {
		easedPositionsRef.current.clear()
		const editor = editorRef.current
		if (editor && editorReady && !result) {
			clearPlaybackShapes(editor)
		}
	}, [result, editorReady])

	return (
		<div className="canvas-card">
			<div className="canvas-header">
				<h2>Workflow canvas</h2>
				<p>
					Drag from a port to draw a path, click a path to set its % open and allowed plan
					types, and edit stage capacity directly on each node. Run the simulation to replay
					patient flow.
				</p>
			</div>
			<div className="canvas-stage">
				<Tldraw
					shapeUtils={shapeUtils}
					bindingUtils={bindingUtils}
					overlayUtils={overlayUtils}
					overrides={overrides}
					components={components}
					options={{ maxPages: 1 }}
					onMount={(editor) => {
						keepConnectionsAtBottom(editor)

						const selectTool = editor.getStateDescendant('select')
						if (selectTool && !selectTool.children?.[PointingPort.id]) {
							selectTool.addChild(PointingPort)
						}

						const hasNodes = editor
							.getCurrentPageShapes()
							.some((shape) => shape.type === 'node')
						if (!hasNodes) {
							seedCanvasFromScenario(editor, defaultScenario)
						}

						editorRef.current = editor
						setEditorReady(true)
						onEditorMount(editor)
					}}
				/>
				{result && uiFrame && (
					<PlaybackControls
						clock={clock}
						frame={uiFrame}
						totalHours={totalHours}
						totalPatients={result.patients.length}
					/>
				)}
			</div>
		</div>
	)
}
