/** Shared angle-math constants and the degree format for the plan layer. */
export const DEGREES_PER_TURN = 360
export const DEGREES_PER_HALF_TURN = 180
export const DEG_TO_RAD = Math.PI / DEGREES_PER_HALF_TURN
export const RAD_TO_DEG = DEGREES_PER_HALF_TURN / Math.PI

const ANGLE_DECIMAL_PLACES = 2

// Render degrees without trailing-zero cruft so a right angle shows "90".
export function formatDegrees(radians: number): string {
  return String(Number((radians * RAD_TO_DEG).toFixed(ANGLE_DECIMAL_PLACES)))
}
