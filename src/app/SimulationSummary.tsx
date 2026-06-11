import { SimulationResult } from '../model/types'

function formatDays(value: number): string {
	return `${value.toFixed(1)} d`
}

function formatPercent(value: number): string {
	return `${value.toFixed(1)}%`
}

export function SimulationSummary({ result }: { result: SimulationResult }) {
	const stageMetrics = Object.values(result.stageMetrics)

	return (
		<aside className="summary-panel">
			<section className="panel-card">
				<h2>Summary</h2>
				<div className="metric-grid">
					<div className="metric-card">
						<span>Total patients</span>
						<strong>{result.summary.totalPatientsGenerated}</strong>
					</div>
					<div className="metric-card">
						<span>Treatment starts</span>
						<strong>{result.summary.totalPatientsReachedTreatmentStart}</strong>
					</div>
					<div className="metric-card">
						<span>Referral to start</span>
						<strong>{formatDays(result.summary.averageReferralToTreatmentStartDays)}</strong>
					</div>
					<div className="metric-card">
						<span>Started on time</span>
						<strong>{formatPercent(result.summary.percentStartedOnTime)}</strong>
					</div>
				</div>
				<ul className="detail-list">
					<li>Median referral to start: {formatDays(result.summary.medianReferralToTreatmentStartDays)}</li>
					<li>Current WIP: {result.summary.currentWip}</li>
					<li>Treatment machine occupancy: {formatPercent(result.summary.treatmentMachineOccupancy * 100)}</li>
					{result.summary.totalPatientsExitedEarly > 0 && (
						<li>
							Exited without a route: {result.summary.totalPatientsExitedEarly} (check path
							restrictions)
						</li>
					)}
				</ul>
			</section>

			<section className="panel-card">
				<h2>Bottleneck ranking</h2>
				<ol className="rank-list">
					{result.bottlenecks.slice(0, 5).map((stage) => (
						<li key={stage.stageId}>
							<div>
								<strong>{stage.label}</strong>
								<span>Score {stage.score.toFixed(2)}</span>
							</div>
							<small>
								Util {formatPercent(stage.utilization * 100)} | Queue {stage.queueLength.toFixed(2)} |
								Overdue {formatPercent(stage.overdueRate * 100)}
							</small>
						</li>
					))}
				</ol>
			</section>

			<section className="panel-card">
				<h2>Stage utilization</h2>
				<table className="resource-table">
					<thead>
						<tr>
							<th>Stage</th>
							<th>Util</th>
							<th>Avg wait</th>
						</tr>
					</thead>
					<tbody>
						{stageMetrics.map((stage) => (
							<tr key={stage.stageId}>
								<td>{stage.label}</td>
								<td>{formatPercent(stage.utilization * 100)}</td>
								<td>{stage.averageWaitHours.toFixed(1)} h</td>
							</tr>
						))}
					</tbody>
				</table>
			</section>
		</aside>
	)
}
