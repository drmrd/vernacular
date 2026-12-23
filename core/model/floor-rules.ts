import { MAX_LENGTH_MM } from '../units/length-bounds'
import { checkNumber, requireRule } from './require-rule'

/** Requires a ceiling height that a story can have. */
export function requireCeilingHeight(height: number): void {
  checkNumber(height, (value) => value > 0 && value <= MAX_LENGTH_MM, {
    rule: 'floor/height',
    message: 'The ceiling height must be above 0 and at most 100 m',
  })
}

export function requireFloorElevation(elevation: number): void {
  requireRule(
    Number.isFinite(elevation),
    'floor/height',
    'The elevation of a floor must be a number',
  )
}
