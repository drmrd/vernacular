import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { assertNonNegativeLength, assertPositiveLength } from '../units/length-bounds'
import type { SillOrLintelSetting } from './opening-sill-and-lintel'
import { requireRule } from './require-rule'
import type { Opening } from './types'

type StoneSetting = Extract<SillOrLintelSetting, { kind: 'stone' }>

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

/**
 * Only the project check asks this. No command refuses it, because lowering a ceiling would then be
 * refused as well (ADR-0320, rule 5).
 */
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

/** Refuses a size of a stone sill or lintel that is out of range. An absent size is not asked. */
export function requireStoneSizes({ height, projection, extension }: StoneSetting): void {
  if (height !== undefined) assertPositiveLength(height, 'Height')
  if (projection !== undefined) assertPositiveLength(projection, 'Projection')
  if (extension !== undefined) assertNonNegativeLength(extension, 'Extension')
}
