import { ComplexityLevel } from './types'

/**
 * Default service-time multipliers by plan complexity, applied at stages with
 * scaleByComplexity enabled (contouring, planning, review, chart check).
 */
export const defaultComplexityServiceFactors: Record<ComplexityLevel, number> = {
	simple2D3D: 0.6,
	standardIMRT: 1,
	complexIMRT: 1.5,
	sbrt: 1.8,
	srs: 2,
}
