import { MAXIMUM_ROOF_PITCH, type UnitSystem } from '../../core'

const INCHES_PER_FOOT = 12
const DEGREES_PER_HALF_TURN = 180
const RISE_DECIMALS = 2
const DEGREE_DECIMALS = 1

function toDegrees(pitch: number): number {
  return (Math.atan(pitch) * DEGREES_PER_HALF_TURN) / Math.PI
}

function fromDegrees(degrees: number): number {
  return Math.tan((degrees * Math.PI) / DEGREES_PER_HALF_TURN)
}

/** The stored rise over run as the text of the field: a rise in 12, or degrees. */
export function formatPitch(pitch: number, units: UnitSystem): string {
  if (units === 'imperial') {
    return String(Number((pitch * INCHES_PER_FOOT).toFixed(RISE_DECIMALS)))
  }
  return toDegrees(pitch).toFixed(DEGREE_DECIMALS)
}

/** The rise over run for the typed text, or null when it is no number or out of range. */
export function parsePitch(text: string, units: UnitSystem): number | null {
  const typed = Number(text)
  const pitch = units === 'imperial' ? typed / INCHES_PER_FOOT : fromDegrees(typed)
  return pitch > 0 && pitch <= MAXIMUM_ROOF_PITCH ? pitch : null
}

/** The sentence for a refused entry, with the range in the unit shown. */
export function pitchRangeMessage(units: UnitSystem): string {
  const limit =
    units === 'imperial'
      ? `${MAXIMUM_ROOF_PITCH * INCHES_PER_FOOT} in 12`
      : `${toDegrees(MAXIMUM_ROOF_PITCH).toFixed(DEGREE_DECIMALS)} degrees`
  return `The pitch must be above 0 and at most ${limit}`
}
