import {
  inchesToMillimeters,
  millimetersToInches,
  roundToDecimalPlaces,
  roundToNearestFraction,
} from '../../core'

// Decimal places the rounded millimeter value keeps after the whole-plus-fraction
// inch conversion below, chosen to erase floating point noise (e.g. 774.6999999999999)
// without discarding any precision a fractional inch could plausibly need in mm.
const FRACTION_RESULT_PRECISION = 4

// The finest chip. A dimension is rounded to it before its whole inches are taken, so
// that a value the field shows as a whole inch is not treated as the inch below.
const FINEST_CHIP_DENOMINATOR = 16

/* eslint-disable no-magic-numbers -- the inch-fraction table is data: each numerator and denominator is the fraction it names. */
export const FRACTION_CHIPS = [
  { label: '1/16"', text: '1/16', fraction: 1 / 16 },
  { label: '1/8"', text: '1/8', fraction: 1 / 8 },
  { label: '1/4"', text: '1/4', fraction: 1 / 4 },
  { label: '3/8"', text: '3/8', fraction: 3 / 8 },
  { label: '1/2"', text: '1/2', fraction: 1 / 2 },
  { label: '5/8"', text: '5/8', fraction: 5 / 8 },
  { label: '3/4"', text: '3/4', fraction: 3 / 4 },
  { label: '7/8"', text: '7/8', fraction: 7 / 8 },
] as const
/* eslint-enable no-magic-numbers */

function roundedInches(valueMm: number): ReturnType<typeof roundToNearestFraction> {
  return roundToNearestFraction(millimetersToInches(valueMm), FINEST_CHIP_DENOMINATOR)
}

/**
 * Replaces the fractional part of a dimension while preserving its whole inches:
 * a width of 30 1/4" pressed with the 1/2" chip becomes 30 1/2", not 30 3/4".
 * Idempotent by construction, since it always derives from the whole inches
 * already present in valueMm rather than accumulating onto the previous press.
 */
export function withFractionSetMm(valueMm: number, fraction: number): number {
  const { whole } = roundedInches(valueMm)
  return roundToDecimalPlaces(inchesToMillimeters(whole + fraction), FRACTION_RESULT_PRECISION)
}

/**
 * The label of the fraction chip matching a dimension's current fractional inches,
 * or null when no chip does, as for a whole number of inches.
 */
export function activeFractionLabel(valueMm: number): string | null {
  const { numerator, denominator } = roundedInches(valueMm)
  const activeChip = FRACTION_CHIPS.find((chip) => chip.fraction === numerator / denominator)
  return activeChip ? activeChip.label : null
}
