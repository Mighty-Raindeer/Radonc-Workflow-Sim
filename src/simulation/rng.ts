export class SeededRng {
	private state: number

	constructor(seed: number) {
		this.state = seed >>> 0
	}

	next(): number {
		this.state = (1664525 * this.state + 1013904223) >>> 0
		return this.state / 0x100000000
	}

	nextInt(minInclusive: number, maxExclusive: number): number {
		return Math.floor(this.next() * (maxExclusive - minInclusive)) + minInclusive
	}

	nextBoolean(probability: number): boolean {
		return this.next() < probability
	}
}
