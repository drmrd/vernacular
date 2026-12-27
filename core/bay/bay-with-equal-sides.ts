import type { Bay } from '../model/bay'
import { bayFaceMeasures, type BayFace } from './bay-face-measures'
import { bayForm, sideAngles, withOneDepth, withSideAngles } from './bay-facets'
import type { BaySideEnd } from './bay-side-ends'

/** What {@link bayWithEqualSides} reads the shared angle and depth from. */
export interface EqualSidesFrom {
  readonly face: BayFace
  /** The side whose angle and depth both sides take. */
  readonly side: BaySideEnd
}

/**
 * The bay whose two sides have the angle of the named side and the depth that side reads at the
 * face. Its stored width stays. A bow has no sides, so it is returned as given.
 *
 * A shallow bay on a much thicker host wall can read 0 or less at the outer face.
 * `bayFromFaceMeasure` stores such a depth as typed, for the bay rules to refuse, so the stored
 * depth is moved here by the difference of the two readings instead.
 */
export function bayWithEqualSides(
  bay: Bay,
  hostThickness: number,
  { face, side }: EqualSidesFrom,
): Bay {
  if (bayForm(bay) === 'bow') return bay
  const { sideDepths } = bayFaceMeasures(bay, hostThickness, face)
  const equal = withOneDepth(withSideAngles(bay, sideAngles(bay)?.[side], undefined))
  const depthMove = sideDepths[side] - bayFaceMeasures(equal, hostThickness, face).depth
  return { ...equal, depth: equal.depth + depthMove }
}
