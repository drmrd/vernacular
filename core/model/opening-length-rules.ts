import { assertNonNegativeLength, assertPositiveLength } from '../units/length-bounds'
import type { Opening } from './types'

export function requireOpeningHeights({
  height,
  sillHeight,
}: Pick<Opening, 'height' | 'sillHeight'>): void {
  assertPositiveLength(height, 'Height')
  assertNonNegativeLength(sillHeight, 'Sill height')
}

export function requireOpeningProjection(projection: number): void {
  assertNonNegativeLength(projection, 'Projection')
}
