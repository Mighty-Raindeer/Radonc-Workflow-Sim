import { calculateBottleneckScore } from '../analysis/capacityMath'
import { BottleneckMetric, StageMetrics } from '../model/types'

export function rankBottlenecks(stageMetrics: Record<string, StageMetrics>): BottleneckMetric[] {
	return Object.values(stageMetrics)
		.map((stage) => ({
			stageId: stage.stageId,
			label: stage.label,
			score: calculateBottleneckScore({
				utilization: stage.utilization,
				queueLength: stage.averageQueueLength,
				overdueRate: stage.overdueRate,
				waitGrowthRate: stage.waitGrowthRate,
			}),
			utilization: stage.utilization,
			queueLength: stage.averageQueueLength,
			overdueRate: stage.overdueRate,
			waitGrowthRate: stage.waitGrowthRate,
		}))
		.sort((a, b) => b.score - a.score)
}
