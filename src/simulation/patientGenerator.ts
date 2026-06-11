import { Patient, ScenarioConfig } from '../model/types'
import { weightedChoice } from './distributions'
import { SeededRng } from './rng'

function generateArrivalTimes(rng: SeededRng, arrivalRatePerDay: number, horizonHours: number): number[] {
	const ratePerHour = arrivalRatePerDay / 24
	const arrivals: number[] = []
	let current = 0

	while (current < horizonHours) {
		const u = Math.max(rng.next(), Number.EPSILON)
		const gap = -Math.log(u) / ratePerHour
		current += gap
		if (current <= horizonHours) {
			arrivals.push(current)
		}
	}

	return arrivals
}

export function generatePatients(scenario: ScenarioConfig, rng: SeededRng): Patient[] {
	const horizonHours = scenario.simulationLengthDays * 24
	const arrivals = generateArrivalTimes(rng, scenario.arrivalRatePerDay, horizonHours)

	return arrivals.map((arrivalTime, index) => {
		const diseaseSite = weightedChoice(
			rng,
			scenario.diseaseSites.map((site) => ({ value: site.id, weight: site.weight }))
		)
		const urgency = weightedChoice(rng, scenario.urgencyDistribution)
		const planComplexity = weightedChoice(rng, scenario.complexityDistribution)
		const fractionCount = weightedChoice(rng, scenario.fractionDistribution)
		const treatmentSlotMinutes = scenario.treatmentSlotMinutesByComplexity[planComplexity]

		return {
			id: `P${String(index + 1).padStart(4, '0')}`,
			arrivalTime,
			diseaseSite,
			urgency,
			planComplexity,
			fractionCount,
			treatmentSlotMinutes,
			history: [],
			treatmentSchedule: [],
			exitedEarly: false,
		}
	})
}
