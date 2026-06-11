import { useCallback, useEffect, useState } from 'react'
import { Editor } from 'tldraw'
import { cloneScenario, defaultScenario } from '../model/defaultScenario'
import { SimulationResult } from '../model/types'
import { runSimulation } from '../simulation/discreteEventEngine'
import { extractScenarioFromCanvas } from '../tldraw/commands/extractScenarioFromCanvas'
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

	return (
		<div className="app-shell">
			<header className="app-header">
				<div>
					<p className="eyebrow">Radiation Oncology Workflow Simulator</p>
					<h1>Build the workflow on canvas, then watch patients flow through it.</h1>
				</div>
				<p className="header-copy">
					Edit stages and paths directly on the canvas: add stages, split paths between teams,
					throttle a path&apos;s % open, or restrict it to certain plan types. Defaults are
					configurable assumptions, not clinical standards.
				</p>
			</header>

			<div className="app-grid">
				<ScenarioPanel
					simulationLengthDays={simulationLengthDays}
					seed={seed}
					issues={issues}
					onRun={() => editor && runFromCanvas(editor, seed, simulationLengthDays)}
					onResetSeed={() => setSeed(defaultScenario.seed)}
					onSimulationDaysChange={setSimulationLengthDays}
					onSeedChange={setSeed}
				/>

				<main className="canvas-panel">
					<TldrawCanvas result={result} onEditorMount={setEditor} />
				</main>

				{result && <SimulationSummary result={result} />}
			</div>
		</div>
	)
}
