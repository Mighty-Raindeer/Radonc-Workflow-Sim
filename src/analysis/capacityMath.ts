export function calculateUtilization(demand: number, capacity: number): number {
	if (capacity <= 0) {
		return 0
	}

	return demand / capacity
}

export function normalize(value: number, ceiling: number): number {
	if (ceiling <= 0) {
		return 0
	}

	return Math.max(0, Math.min(1, value / ceiling))
}

export function calculateBottleneckScore(input: {
	utilization: number
	queueLength: number
	overdueRate: number
	waitGrowthRate: number
	queueLengthCeiling?: number
	waitGrowthCeiling?: number
}): number {
	const normalizedUtilization = normalize(input.utilization, 1.2)
	const normalizedQueueLength = normalize(input.queueLength, input.queueLengthCeiling ?? 12)
	const normalizedOverdueRate = normalize(input.overdueRate, 1)
	const normalizedWaitGrowthRate = normalize(input.waitGrowthRate, input.waitGrowthCeiling ?? 24)

	return (
		0.4 * normalizedUtilization +
		0.3 * normalizedQueueLength +
		0.2 * normalizedOverdueRate +
		0.1 * normalizedWaitGrowthRate
	)
}
