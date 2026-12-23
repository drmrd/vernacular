import { formatLengthLimit } from '../units/format-adaptive-length'
import { MAX_LENGTH_MM } from '../units/length-bounds'
import { preferencesForUnits } from '../units/preferences-for-units'
import { checkNumber, requireRule } from './require-rule'
import type { UnitSystem } from './types'

/** Requires a ceiling height that a story can have. The sentence names the greatest in `units`. */
export function requireCeilingHeight(height: number, units: UnitSystem): void {
  const greatest = formatLengthLimit(MAX_LENGTH_MM, preferencesForUnits(units))
  checkNumber(height, (value) => value > 0 && value <= MAX_LENGTH_MM, {
    rule: 'floor/height',
    message: `The ceiling height must be above 0 and at most ${greatest}`,
  })
}

export function requireFloorElevation(elevation: number): void {
  requireRule(
    Number.isFinite(elevation),
    'floor/height',
    'The elevation of a floor must be a number',
  )
}
