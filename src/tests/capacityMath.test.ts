import { describe, expect, it } from 'vitest'
import { calculateUtilization } from '../analysis/capacityMath'
import { littleLaw } from '../analysis/littleLaw'

describe('capacity math', () => {
	it("computes Little's Law", () => {
		expect(littleLaw(2, 5)).toBe(10)
	})

	it('computes utilization', () => {
		expect(calculateUtilization(12, 20)).toBeCloseTo(0.6)
	})
})
