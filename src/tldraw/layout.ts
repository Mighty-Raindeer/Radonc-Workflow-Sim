export const SEED_GRID_COLUMNS = 4
export const SEED_X_GAP = 320
export const SEED_Y_GAP = 380

/** Initial grid position for a stage node when seeding the canvas. */
export function seedNodePosition(index: number) {
	return {
		x: 80 + (index % SEED_GRID_COLUMNS) * SEED_X_GAP,
		y: 80 + Math.floor(index / SEED_GRID_COLUMNS) * SEED_Y_GAP,
	}
}
