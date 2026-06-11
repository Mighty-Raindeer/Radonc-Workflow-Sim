import { WeightedEntry } from '../model/types'
import { SeededRng } from './rng'

export function uniform(rng: SeededRng, min: number, max: number): number {
	return min + (max - min) * rng.next()
}

export function triangular(rng: SeededRng, min: number, mode: number, max: number): number {
	const u = rng.next()
	const pivot = (mode - min) / (max - min)

	if (u <= pivot) {
		return min + Math.sqrt(u * (max - min) * (mode - min))
	}

	return max - Math.sqrt((1 - u) * (max - min) * (max - mode))
}

export function weightedChoice<T>(rng: SeededRng, entries: WeightedEntry<T>[]): T {
	const totalWeight = entries.reduce((sum, entry) => sum + entry.weight, 0)
	const draw = rng.next() * totalWeight
	let cumulative = 0

	for (const entry of entries) {
		cumulative += entry.weight
		if (draw <= cumulative) {
			return entry.value
		}
	}

	return entries[entries.length - 1].value
}

export function logNormal(rng: SeededRng, mean: number, sigma: number): number {
	const u1 = Math.max(rng.next(), Number.EPSILON)
	const u2 = rng.next()
	const normal = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2)
	return Math.exp(mean + sigma * normal)
}
