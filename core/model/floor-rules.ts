import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { formatLengthLimit } from '../units/format-adaptive-length'
import { MAX_LENGTH_MM } from '../units/length-bounds'
import { preferencesForUnits } from '../units/preferences-for-units'
import { floorAboveOf } from './floor-above'
import { checkNumber, requireRule } from './require-rule'
import { storyHeightOf } from './story-height'
import type { Floor, UnitSystem } from './types'

/** The least depth between the wall tops of a story and the floor above that is a floor structure. */
export const MINIMUM_FLOOR_STRUCTURE_DEPTH_MM = 50

/** The depth in millimeters of the floor structure that a new floor or basement is placed on. It is
 *  also the placeholder thickness of a slab with no floor below it or a gap under the minimum. A
 *  layered assembly (the construction profiles of ADR-0034) replaces the placeholder later. */
export const DEFAULT_FLOOR_SLAB_THICKNESS_MM = 250

/** Requires a ceiling height that a story can have. The sentence names the greatest in `units`. */
export function requireCeilingHeight(height: number, units: UnitSystem): void {
  const greatest = formatLengthLimit(MAX_LENGTH_MM, preferencesForUnits(units))
  checkNumber(height, (value) => value > 0 && value <= MAX_LENGTH_MM, {
    rule: 'floor/height',
    message: `The ceiling height must be above 0 and at most ${greatest}`,
  })
}

/** Requires a height that a story can be given, with the same greatest as a ceiling height. */
export function requireStoryHeight(height: number, units: UnitSystem): void {
  checkNumber(height, (value) => value > 0, {
    rule: 'floor/height',
    message: 'The story height must be a number above 0',
  })
  const greatest = formatLengthLimit(MAX_LENGTH_MM, preferencesForUnits(units))
  requireRule(
    height <= MAX_LENGTH_MM,
    'floor/height',
    `The story height must be above 0 and at most ${greatest}`,
  )
}

/** The story height of a floor, requiring a floor above it. */
export function requireStoryHeightOf(floors: readonly Floor[], floor: Floor): number {
  const height = storyHeightOf(floors, floor)
  requireRule(
    height !== undefined,
    'floor/no-floor-above',
    'There is no floor above this one, so it has no story height. Add a floor above it first.',
  )
  return height as number
}

export function requireFloorElevation(elevation: number): void {
  requireRule(
    Number.isFinite(elevation),
    'floor/height',
    'The elevation of a floor must be a number',
  )
}

/** The depth from the wall tops of `below` up to `above`. Negative where its ceiling reaches past
 *  the floor of `above`. A depth that rounding leaves just under the minimum is the minimum, so
 *  the rule and the drawn slab agree at the limit. */
export function floorStructureDepth(below: Floor, above: Floor): number {
  const depth = above.elevation - (below.elevation + below.defaultCeilingHeight)
  const isRounding = Math.abs(MINIMUM_FLOOR_STRUCTURE_DEPTH_MM - depth) <= LENGTH_TOLERANCE_MM
  return isRounding ? MINIMUM_FLOOR_STRUCTURE_DEPTH_MM : depth
}

/** How far the ceiling of a floor reaches into the least structure under the floor above. */
function storyShortfall(floor: Floor, floors: readonly Floor[]): number {
  const aboveId = floorAboveOf(floors, floor)
  const above = floors.find((candidate) => candidate.id === aboveId)
  if (above === undefined) return 0
  return MINIMUM_FLOOR_STRUCTURE_DEPTH_MM - floorStructureDepth(floor, above)
}

/** Requires that the ceiling of a floor stays under the floor above, or reaches no further into it
 *  than `shortfallBefore`, within the length tolerance. */
export function requireStoryFit(floor: Floor, floors: readonly Floor[], shortfallBefore = 0): void {
  requireRule(
    storyShortfall(floor, floors) <= Math.max(0, shortfallBefore) + LENGTH_TOLERANCE_MM,
    'floor/story-fit',
    'The ceiling of a story must leave room for the floor above. Lower the ceiling or make the story taller.',
  )
}

/** Requires that a change to the floors makes no ceiling reach further into the floor above it. */
export function requireStoriesStillFit(before: readonly Floor[], after: readonly Floor[]): void {
  for (const floor of after) {
    const old = before.find(({ id }) => id === floor.id)
    requireStoryFit(floor, after, old && storyShortfall(old, before))
  }
}
