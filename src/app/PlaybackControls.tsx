import { PlaybackFrame } from '../analysis/playbackFrames'
import { ComplexityLevel, COMPLEXITY_LEVELS } from '../model/types'
import { COMPLEXITY_CHIP_LABELS } from '../nodes/types/shared'
import { COMPLEXITY_COLORS } from '../tldraw/shapes/PatientTokenShape'
import { PlaybackClock, SPEED_OPTIONS, TimeUnit } from './usePlaybackClock'

interface PlaybackControlsProps {
	clock: PlaybackClock
	frame: PlaybackFrame
	totalHours: number
	totalPatients: number
}

function formatSimTime(hour: number, unit: TimeUnit): string {
	if (unit === 'hours') {
		return `t = ${hour.toFixed(1)} h`
	}

	const day = Math.floor(hour / 24) + 1
	const hourOfDay = Math.floor(hour % 24)
	const minutes = Math.floor((hour % 1) * 60)
	return `Day ${day} • ${String(hourOfDay).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
}

export function PlaybackControls({ clock, frame, totalHours, totalPatients }: PlaybackControlsProps) {
	const scrubStep = clock.unit === 'hours' ? 0.25 : 1

	return (
		<div className="playback-layer">
			<div className="playback-toolbar">
				<button className="secondary-button" onClick={clock.toggle}>
					{clock.isPlaying ? 'Pause' : 'Play'}
				</button>
				<button className="secondary-button" onClick={clock.replay}>
					Replay
				</button>
				<select
					className="playback-speed"
					value={clock.hoursPerSecond}
					onChange={(event) => clock.setHoursPerSecond(Number(event.target.value))}
					aria-label="Playback speed"
				>
					{SPEED_OPTIONS.map((option) => (
						<option key={option.hoursPerSecond} value={option.hoursPerSecond}>
							{option.label}
						</option>
					))}
				</select>
				<div className="playback-unit" role="group" aria-label="Time unit">
					<button
						className={clock.unit === 'hours' ? 'playback-unit_active' : ''}
						onClick={() => clock.setUnit('hours')}
					>
						h
					</button>
					<button
						className={clock.unit === 'days' ? 'playback-unit_active' : ''}
						onClick={() => clock.setUnit('days')}
					>
						d
					</button>
				</div>
				<div className="playback-readout">
					<span>
						WIP {frame.wipCount} | Started {frame.startedCount}/{totalPatients}
					</span>
					<strong>{formatSimTime(clock.hour, clock.unit)}</strong>
				</div>
			</div>

			<input
				className="playback-scrubber"
				type="range"
				min={0}
				max={totalHours}
				step={scrubStep}
				value={clock.hour}
				onChange={(event) => clock.scrubTo(Number(event.target.value))}
				aria-label="Playback position"
			/>

			<div className="playback-legend">
				{COMPLEXITY_LEVELS.map((complexity: ComplexityLevel) => (
					<span key={complexity} className="playback-legend-item">
						<i style={{ background: COMPLEXITY_COLORS[complexity] }} />
						{COMPLEXITY_CHIP_LABELS[complexity]}
					</span>
				))}
			</div>
		</div>
	)
}
