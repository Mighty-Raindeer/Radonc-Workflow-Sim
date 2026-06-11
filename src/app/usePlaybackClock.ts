import { useEffect, useRef, useState } from 'react'

export type TimeUnit = 'hours' | 'days'

export interface SpeedOption {
	label: string
	hoursPerSecond: number
}

/** Playback speed in simulated time per real second. */
export const SPEED_OPTIONS: SpeedOption[] = [
	{ label: '30 min / s', hoursPerSecond: 0.5 },
	{ label: '1 h / s', hoursPerSecond: 1 },
	{ label: '3 h / s', hoursPerSecond: 3 },
	{ label: '6 h / s', hoursPerSecond: 6 },
	{ label: '12 h / s', hoursPerSecond: 12 },
	{ label: '1 day / s', hoursPerSecond: 24 },
	{ label: '2 days / s', hoursPerSecond: 48 },
	{ label: '5 days / s', hoursPerSecond: 120 },
]

const DEFAULT_HOURS_PER_SECOND = 24
const UI_UPDATE_INTERVAL_MS = 120

export interface PlaybackClock {
	/** Throttled hour for UI display; the live value drives onFrame every animation frame. */
	hour: number
	isPlaying: boolean
	hoursPerSecond: number
	unit: TimeUnit
	toggle: () => void
	replay: () => void
	scrubTo: (hour: number) => void
	setHoursPerSecond: (hoursPerSecond: number) => void
	setUnit: (unit: TimeUnit) => void
}

/**
 * Wall-clock playback over simulated hours, advancing at a user-selected
 * sim-time-per-second rate. Runs a single requestAnimationFrame loop and calls
 * `onFrame(hour, dtSeconds, snap)` every frame — even while paused, so token
 * easing can settle and tokens follow node drags. React state for the readout
 * is only updated a few times per second to keep the loop cheap.
 */
export function usePlaybackClock(
	totalHours: number,
	resetKey: unknown,
	onFrame: (hour: number, dtSeconds: number, snap: boolean) => void
): PlaybackClock {
	const [uiHour, setUiHour] = useState(0)
	const [isPlaying, setIsPlaying] = useState(true)
	const [hoursPerSecond, setHoursPerSecond] = useState(DEFAULT_HOURS_PER_SECOND)
	const [unit, setUnit] = useState<TimeUnit>('days')

	const hourRef = useRef(0)
	const playingRef = useRef(true)
	const speedRef = useRef(DEFAULT_HOURS_PER_SECOND)
	const snapNextFrameRef = useRef(true)
	const onFrameRef = useRef(onFrame)

	onFrameRef.current = onFrame
	playingRef.current = isPlaying
	speedRef.current = hoursPerSecond

	useEffect(() => {
		hourRef.current = 0
		setUiHour(0)
		setIsPlaying(true)
		snapNextFrameRef.current = true
	}, [resetKey])

	useEffect(() => {
		let frameId = 0
		let lastTimestamp = performance.now()
		let lastUiUpdate = 0

		const loop = (timestamp: number) => {
			// Clamp dt so a background tab doesn't fast-forward wildly on return.
			const dtSeconds = Math.min(0.1, Math.max(0, (timestamp - lastTimestamp) / 1000))
			lastTimestamp = timestamp

			if (playingRef.current && totalHours > 0) {
				const next = hourRef.current + dtSeconds * speedRef.current
				if (next >= totalHours) {
					hourRef.current = totalHours
					setUiHour(totalHours)
					setIsPlaying(false)
				} else {
					hourRef.current = next
				}
			}

			onFrameRef.current(hourRef.current, dtSeconds, snapNextFrameRef.current)
			snapNextFrameRef.current = false

			if (timestamp - lastUiUpdate > UI_UPDATE_INTERVAL_MS) {
				lastUiUpdate = timestamp
				setUiHour(hourRef.current)
			}

			frameId = window.requestAnimationFrame(loop)
		}

		frameId = window.requestAnimationFrame(loop)
		return () => window.cancelAnimationFrame(frameId)
	}, [totalHours])

	return {
		hour: uiHour,
		isPlaying,
		hoursPerSecond,
		unit,
		toggle: () => {
			if (!isPlaying && hourRef.current >= totalHours) {
				hourRef.current = 0
				setUiHour(0)
				snapNextFrameRef.current = true
			}
			setIsPlaying((value) => !value)
		},
		replay: () => {
			hourRef.current = 0
			setUiHour(0)
			snapNextFrameRef.current = true
			setIsPlaying(true)
		},
		scrubTo: (value: number) => {
			const clamped = Math.max(0, Math.min(totalHours, value))
			hourRef.current = clamped
			setUiHour(clamped)
			snapNextFrameRef.current = true
		},
		setHoursPerSecond,
		setUnit,
	}
}
