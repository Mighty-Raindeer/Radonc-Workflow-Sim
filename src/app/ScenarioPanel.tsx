interface ScenarioPanelProps {
	simulationLengthDays: number
	seed: number
	issues: string[]
	onRun: () => void
	onResetSeed: () => void
	onSimulationDaysChange: (value: number) => void
	onSeedChange: (value: number) => void
}

export function ScenarioPanel(props: ScenarioPanelProps) {
	return (
		<aside className="control-panel">
			<section className="panel-card">
				<h2>Scenario</h2>
				<label>
					<span>Simulation length (days)</span>
					<input
						type="number"
						min="1"
						step="1"
						value={props.simulationLengthDays}
						onChange={(event) => props.onSimulationDaysChange(Number(event.target.value))}
					/>
				</label>
				<label>
					<span>Seed</span>
					<input
						type="number"
						step="1"
						value={props.seed}
						onChange={(event) => props.onSeedChange(Number(event.target.value))}
					/>
				</label>
				<div className="button-row">
					<button className="primary-button" onClick={props.onRun}>
						Run simulation
					</button>
					<button className="secondary-button" onClick={props.onResetSeed}>
						Reset seed
					</button>
				</div>
				<p className="muted-copy">
					Arrival rate lives on the Patient Arrivals node. Stage capacity, FTE, service times,
					and due dates are edited directly on each canvas node.
				</p>
			</section>

			{props.issues.length > 0 && (
				<section className="panel-card panel-card_warning">
					<h2>Workflow checks</h2>
					<ul className="issue-list">
						{props.issues.map((issue) => (
							<li key={issue}>{issue}</li>
						))}
					</ul>
				</section>
			)}

			<section className="panel-card">
				<h2>How paths work</h2>
				<ul className="detail-list">
					<li>Drag from a node&apos;s right port to create a new path.</li>
					<li>Click a path to set % open — 50% gets half the flow of a 100% path.</li>
					<li>Restrict a path or stage to specific plan complexities with the chips.</li>
					<li>Backward paths model rework loops.</li>
				</ul>
			</section>
		</aside>
	)
}
