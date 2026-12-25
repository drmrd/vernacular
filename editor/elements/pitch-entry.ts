import { allowedRoofPitch, MAXIMUM_ROOF_PITCH, type UnitSystem } from '../../core'

const INCHES_PER_FOOT = 12
const DEGREES_PER_HALF_TURN = 180
const DEGREES_PER_QUARTER_TURN = 90
const RISE_DECIMALS = 2
const DEGREE_DECIMALS = 1

function toDegrees(pitch: number): number {
  return (Math.atan(pitch) * DEGREES_PER_HALF_TURN) / Math.PI
}

/** From a quarter turn on, a plane has no rise over run: it is steeper than every pitch. */
function fromDegrees(degrees: number): number {
  if (degrees >= DEGREES_PER_QUARTER_TURN) return Infinity
  return Math.tan((degrees * Math.PI) / DEGREES_PER_HALF_TURN)
}

/** The stored rise over run as the text of the field: a rise in 12, or degrees. */
export function formatPitch(pitch: number, units: UnitSystem): string {
  if (units === 'imperial') {
    return String(Number((pitch * INCHES_PER_FOOT).toFixed(RISE_DECIMALS)))
  }
  return toDegrees(pitch).toFixed(DEGREE_DECIMALS)
}

const PLAIN_DECIMAL = /^(?:\d+(?:\.\d+)?|\.\d+)$/

/** Whether the text reads as a number, in range or not. */
export function isPitchNumber(text: string): boolean {
  return PLAIN_DECIMAL.test(text.trim())
}

/** The rise over run for the typed text, or null when it is no plain decimal or out of range. */
export function parsePitch(text: string, units: UnitSystem): number | null {
  const trimmed = text.trim()
  if (!PLAIN_DECIMAL.test(trimmed)) return null
  const typed = Number(trimmed)
  if (units === 'imperial') return allowedRoofPitch(typed / INCHES_PER_FOOT)
  return allowedRoofPitch(fromDegrees(typed), printedLimitError())
}

/** How far the steepest pitch, as the field prints it in degrees, is past the steepest pitch. */
function printedLimitError(): number {
  return fromDegrees(Number(formatPitch(MAXIMUM_ROOF_PITCH, 'metric'))) - MAXIMUM_ROOF_PITCH
}

function maximumPitchText(units: UnitSystem): string {
  const printedLimit = formatPitch(MAXIMUM_ROOF_PITCH, units)
  return units === 'imperial' ? `${printedLimit} in 12` : `${printedLimit} degrees`
}

/** The sentence for a refused entry, with the range in the unit shown. */
export function pitchRangeMessage(units: UnitSystem): string {
  return `The pitch must be above 0 and at most ${maximumPitchText(units)}`
}

/** Like `parsePitch`, and 0 too: a level plane. */
export function parsePitchOrLevel(text: string, units: UnitSystem): number | null {
  const trimmed = text.trim()
  return PLAIN_DECIMAL.test(trimmed) && Number(trimmed) === 0 ? 0 : parsePitch(text, units)
}

/** The sentence for a refused entry in a field that takes a level plane, with the range shown. */
export function pitchOrLevelRangeMessage(units: UnitSystem): string {
  return `The pitch must be at least 0 and at most ${maximumPitchText(units)}`
}
