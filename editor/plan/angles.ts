/** Shared angle-math constants and the degree format for the plan layer. */
export const DEGREES_PER_TURN = 360
export const DEGREES_PER_HALF_TURN = 180
export const DEG_TO_RAD = Math.PI / DEGREES_PER_HALF_TURN
export const RAD_TO_DEG = DEGREES_PER_HALF_TURN / Math.PI

const ANGLE_DECIMAL_PLACES = 2
// Enough places to keep any angle a person types, and few enough to drop the noise of the radians.
const STORED_DEGREE_PLACES = 9

/** A bearing in whole degrees from 0 to 359. */
export function wholeBearing(bearingDeg: number): number {
  return (Math.round(bearingDeg) + DEGREES_PER_TURN) % DEGREES_PER_TURN
}

// Render degrees without trailing-zero cruft so a right angle shows "90".
export function formatDegrees(radians: number): string {
  return String(Number((radians * RAD_TO_DEG).toFixed(ANGLE_DECIMAL_PLACES)))
}

/** The degrees to store for an angle in radians, without the rounding error of the conversion. */
export function storedDegrees(radians: number): number {
  return Number((radians * RAD_TO_DEG).toFixed(STORED_DEGREE_PLACES))
}
