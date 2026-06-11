import { useCallback, useEffect, useState } from 'react'
import { Editor } from 'tldraw'
import { cloneScenario, defaultScenario } from '../model/defaultScenario'
import { SimulationResult } from '../model/types'
import { runSimulation } from '../simulation/discreteEventEngine'
import { extractScenarioFromCanvas } from '../tldraw/commands/extractScenarioFromCanvas'
import {
	applyLayout,
	parseLayout,
	resetCanvasToScenario,
	serializeLayout,
} from '../tldraw/commands/layoutPersistence'
import { ScenarioPanel } from './ScenarioPanel'
import { SimulationSummary } from './SimulationSummary'
import { TldrawCanvas } from './TldrawCanvas'

export default function App() {
	const [editor, setEditor] = useState<Editor | null>(null)
	const [simulationLengthDays, setSimulationLengthDays] = useState(
		defaultScenario.simulationLengthDays
	)
	const [seed, setSeed] = useState(defaultScenario.seed)
	const [result, setResult] = useState<SimulationResult | null>(null)
	const [issues, setIssues] = useState<string[]>([])
	const [loadError, setLoadError] = useState<string | null>(null)

	const runFromCanvas = useCallback(
		(currentEditor: Editor, currentSeed: number, currentDays: number) => {
			const base = cloneScenario(defaultScenario)
			base.seed = currentSeed
			base.simulationLengthDays = Math.max(1, currentDays)

			const extracted = extractScenarioFromCanvas(currentEditor, base)
			setIssues(extracted.issues)
			setResult(runSimulation(extracted.scenario))
		},
		[]
	)

	useEffect(() => {
		if (editor) {
			runFromCanvas(editor, seed, simulationLengthDays)
		}
		// Initial run once the canvas is mounted and seeded; later runs are manual.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [editor])

	const handleSaveLayout = useCallback(() => {
		if (!editor) {
			return
		}

		const layout = serializeLayout(editor, { simulationLengthDays, seed })
		const blob = new Blob([JSON.stringify(layout, null, '\t')], { type: 'application/json' })
		const url = URL.createObjectURL(blob)
		const anchor = document.createElement('a')
		anchor.href = url
		anchor.download = `radonc-workflow-${new Date().toISOString().slice(0, 10)}.json`
		anchor.click()
		URL.revokeObjectURL(url)
	}, [editor, simulationLengthDays, seed])

	const handleLoadLayout = useCallback(
		async (file: File) => {
			if (!editor) {
				return
			}

			try {
				const layout = parseLayout(await file.text())
				applyLayout(editor, layout)
				setSimulationLengthDays(layout.simulationLengthDays)
				setSeed(layout.seed)
				setLoadError(null)
				runFromCanvas(editor, layout.seed, layout.simulationLengthDays)
			} catch (error) {
				setLoadError(error instanceof Error ? error.message : 'Could not load that file.')
			}
		},
		[editor, runFromCanvas]
	)

	const handleResetWorkflow = useCallback(() => {
		if (!editor) {
			return
		}

		resetCanvasToScenario(editor, defaultScenario)
		setSimulationLengthDays(defaultScenario.simulationLengthDays)
		setSeed(defaultScenario.seed)
		setLoadError(null)
		runFromCanvas(editor, defaultScenario.seed, defaultScenario.simulationLengthDays)
	}, [editor, runFromCanvas])

	return (
		<div className="app-shell">
			<header className="app-header">
				<div>
					<p className="eyebrow">Radiation Oncology Workflow Simulator</p>
					<h1>Build the workflow on canvas, then watch patients flow through it.</h1>
				</div>
				<p className="header-copy">
					Edit stages and paths directly on the canvas. Defaults are configurable assumptions,
					not clinical standards.
				</p>
			</header>

			<div className="app-grid">
				<ScenarioPanel
					simulationLengthDays={simulationLengthDays}
					seed={seed}
					issues={issues}
					loadError={loadError}
					onRun={() => editor && runFromCanvas(editor, seed, simulationLengthDays)}
					onResetSeed={() => setSeed(defaultScenario.seed)}
					onSimulationDaysChange={setSimulationLengthDays}
					onSeedChange={setSeed}
					onSaveLayout={handleSaveLayout}
					onLoadLayout={handleLoadLayout}
					onResetWorkflow={handleResetWorkflow}
				/>

				<main className="canvas-panel">
					<TldrawCanvas result={result} onEditorMount={setEditor} />
				</main>

				{result && <SimulationSummary result={result} />}
			</div>
		</div>
	)
}
