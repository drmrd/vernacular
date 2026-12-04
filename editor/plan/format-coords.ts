import { formatAdaptiveLength, type Point, type UnitPreferences } from '../../core'

/**
 * Formats a world point as an `x, y` coordinate readout in the project's units, each
 * axis run through the same adaptive length formatter the rest of the editor uses.
 */
export function formatCoords(world: Point, preferences: UnitPreferences): string {
  return `${formatAdaptiveLength(world.x, preferences)}, ${formatAdaptiveLength(world.y, preferences)}`
}

const MINUS_SIGN = '−'

export interface CoordinateCell {
  readonly sign: string
  readonly magnitude: string
}

function coordinateCell(value: number, preferences: UnitPreferences): CoordinateCell {
  const magnitude = formatAdaptiveLength(Math.abs(value), preferences)
  const isNonZeroNegative = value < 0 && /[1-9]/.test(magnitude)
  return { sign: isNonZeroNegative ? MINUS_SIGN : '', magnitude }
}

/**
 * Splits a world point into per-axis sign and magnitude, so the readout can reserve a fixed
 * slot for each. A negative value whose magnitude prints as zero carries no sign.
 */
export function coordinateCells(
  world: Point,
  preferences: UnitPreferences,
): { readonly x: CoordinateCell; readonly y: CoordinateCell } {
  return { x: coordinateCell(world.x, preferences), y: coordinateCell(world.y, preferences) }
}
