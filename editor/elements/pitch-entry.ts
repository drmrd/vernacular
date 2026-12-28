import { allowedRoofPitch, MAXIMUM_ROOF_PITCH, type UnitSystem } from '../../core'

const INCHES_PER_FOOT = 12
const DEGREES_PER_HALF_TURN = 180
const DEGREES_PER_QUARTER_TURN = 90
const RISE_DECIMALS = 2
const DEGREE_DECIMALS = 1

function toDegrees(pitch: number): number {
  return (Math.atan(pitch) * DEGREES_PER_HALF_TURN) / Math.PI
}

/**
 * From a quarter turn on, a plane has no rise over run: it is steeper than every pitch. The tangent
 * of a negative angle can be positive again, so such an angle is below every pitch.
 */
function fromDegrees(degrees: number): number {
  if (degrees < 0) return -Infinity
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

/** A decimal, alone or with the run that it rises in (6/12, 6:12, 6 in 12) or a sign for degrees. */
const WRITTEN_PITCH =
  /^(?<amount>-?(?:\d+(?:\.\d+)?|\.\d+))\s*(?:(?:[/:]|in)\s*(?<run>\d+(?:\.\d+)?|\.\d+)|(?<degrees>°|deg(?:rees)?))?$/i

/** The numbers of a pitch as it was typed. One with no run and no degrees is a bare number. */
interface WrittenPitch {
  amount: number
  run: number | undefined
  inDegrees: boolean
}

function readWrittenPitch(text: string): WrittenPitch | null {
  const { amount, run, degrees } = WRITTEN_PITCH.exec(text.trim())?.groups ?? {}
  if (amount === undefined || Number(run) === 0) return null
  return {
    amount: Number(amount),
    run: run === undefined ? undefined : Number(run),
    inDegrees: degrees !== undefined,
  }
}

/** Whether the text reads as a pitch, in range or not. */
export function isPitchText(text: string): boolean {
  return readWrittenPitch(text) !== null
}

/**
 * The rise over run for the typed text, or null when it is no pitch or out of range. The unit system
 * decides only what a bare number is: a rise in 12, or degrees.
 */
export function parsePitch(text: string, units: UnitSystem): number | null {
  const written = readWrittenPitch(text)
  if (written === null) return null
  const { amount, run, inDegrees } = written
  if (inDegrees || (run === undefined && units === 'metric')) {
    return allowedRoofPitch(fromDegrees(amount), printedLimitError())
  }
  return allowedRoofPitch(amount / (run ?? INCHES_PER_FOOT))
}

/** How far the steepest pitch, as the field prints it in degrees, is past the steepest pitch. */
function printedLimitError(): number {
  return fromDegrees(Number(formatPitch(MAXIMUM_ROOF_PITCH, 'metric'))) - MAXIMUM_ROOF_PITCH
}

function maximumPitchText(units: UnitSystem): string {
  const printedLimit = formatPitch(MAXIMUM_ROOF_PITCH, units)
  return units === 'imperial' ? `${printedLimit} in 12` : `${printedLimit} degrees`
}

/** The sentence for a text that is no pitch: what to type. */
export function pitchHint(units: UnitSystem): string {
  return units === 'imperial'
    ? 'Enter a rise in 12, such as 6 or 6/12, or an angle such as 30°.'
    : 'Enter an angle in degrees, such as 30, or a rise in 12 such as 6/12.'
}

/** The sentence for a pitch out of range, with the range in the unit shown. */
export function pitchRangeMessage(units: UnitSystem): string {
  return `The pitch must be above 0 and at most ${maximumPitchText(units)}`
}

/** Like `parsePitch`, and 0 too: a level plane. */
export function parsePitchOrLevel(text: string, units: UnitSystem): number | null {
  return readWrittenPitch(text)?.amount === 0 ? 0 : parsePitch(text, units)
}

/** The sentence for a pitch out of range in a field that takes a level plane. */
export function pitchOrLevelRangeMessage(units: UnitSystem): string {
  return `The pitch must be at least 0 and at most ${maximumPitchText(units)}`
}
