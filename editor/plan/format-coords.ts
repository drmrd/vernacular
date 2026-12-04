import {
  feetToMillimeters,
  formatAdaptiveLength,
  inchesToMillimeters,
  metersToMillimeters,
  type DisplayPrecision,
  type Point,
  type UnitPreferences,
} from '../../core'

/**
 * Formats a world point as an `x, y` coordinate readout in the project's units, each
 * axis run through the same adaptive length formatter the rest of the editor uses.
 */
export function formatCoords(world: Point, preferences: UnitPreferences): string {
  return `${formatAdaptiveLength(world.x, preferences)}, ${formatAdaptiveLength(world.y, preferences)}`
}

export const MINUS_SIGN = '\u2212'

export interface CoordinateCell {
  readonly sign: string
  readonly magnitude: string
}

/** Unit labels carry no digits 1-9, so any such digit means the formatted length is not zero. */
function printsAsZero(formattedLength: string): boolean {
  return !/[1-9]/.test(formattedLength)
}

function coordinateCell(value: number, preferences: UnitPreferences): CoordinateCell {
  const magnitude = formatAdaptiveLength(Math.abs(value), preferences)
  const showsMinus = value < 0 && !printsAsZero(magnitude)
  return { sign: showsMinus ? MINUS_SIGN : '', magnitude }
}

export interface CoordinateCells {
  readonly x: CoordinateCell
  readonly y: CoordinateCell
}

const EMPTY_CELL: CoordinateCell = { sign: '', magnitude: '' }

/** The cells of a readout with no pointer position: both axes blank. */
export const EMPTY_COORDINATE_CELLS: CoordinateCells = { x: EMPTY_CELL, y: EMPTY_CELL }

/**
 * Splits a world point into per-axis sign and magnitude, so the readout can reserve a fixed
 * slot for each. A negative value whose magnitude prints as zero carries no sign.
 */
export function coordinateCells(world: Point, preferences: UnitPreferences): CoordinateCells {
  return { x: coordinateCell(world.x, preferences), y: coordinateCell(world.y, preferences) }
}

// The upper edge of each metric form: the largest length the form's rounding can still carry
// up a digit (99.99 mm prints "100 mm"), and 1000 m as the readout's range limit. Formatting
// the edge gives the widest string the form prints, whatever the form's precision.
const READOUT_RANGE_LIMIT_METERS = 1000
const METRIC_UPPER_EDGE_MM = {
  meters: metersToMillimeters(READOUT_RANGE_LIMIT_METERS),
  centimeters: 999.99,
  millimeters: 99.99,
}
const IMPERIAL_RESERVE_FEET = 1000
const DECIMAL_BASE = 10

function precisionStepInches(precision: DisplayPrecision): number {
  return precision.kind === 'fraction'
    ? 1 / precision.denominator
    : DECIMAL_BASE ** -precision.places
}

/**
 * The widest magnitude strings the readout prints for any value under 1000 m or 1000 ft,
 * one per adaptive form, so a slot can reserve its width before any value arrives.
 */
export function coordinateReserve(preferences: UnitPreferences): string[] {
  if (preferences.system === 'metric') {
    return Object.values(METRIC_UPPER_EDGE_MM).map((mm) => formatAdaptiveLength(mm, preferences))
  }
  const stepMm = inchesToMillimeters(precisionStepInches(preferences.imperialLengthPrecision))
  return [formatAdaptiveLength(feetToMillimeters(IMPERIAL_RESERVE_FEET) - stepMm, preferences)]
}
