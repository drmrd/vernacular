import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { assertNonNegativeLength, assertPositiveLength } from '../units/length-bounds'
import { requireRule } from './require-rule'
import type { Opening } from './types'

export function requireOpeningHeights({
  height,
  sillHeight,
}: Pick<Opening, 'height' | 'sillHeight'>): void {
  assertPositiveLength(height, 'Height')
  assertNonNegativeLength(sillHeight, 'Sill height')
}

export function openingHeadIsAboveWall(
  { height, sillHeight }: Pick<Opening, 'height' | 'sillHeight'>,
  wallHeightMm: number,
): boolean {
  return sillHeight + height - wallHeightMm > LENGTH_TOLERANCE_MM
}

export function requireOpeningHeadWithinWall(opening: Opening, wallHeightMm: number): void {
  requireRule(
    !openingHeadIsAboveWall(opening, wallHeightMm),
    'opening/head-below-wall-top',
    'The head of the opening is above the top of the wall',
  )
}

export function requireOpeningProjection(projection: number): void {
  assertNonNegativeLength(projection, 'Projection')
}
