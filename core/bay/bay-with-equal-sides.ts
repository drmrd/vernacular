import type { Bay } from '../model/bay'
import { bayFaceMeasures, type BayFace } from './bay-face-measures'
import { bayForm, sideAngles, withOneDepth, withSideAngles } from './bay-facets'
import { bayFromFaceMeasure } from './bay-from-face-measure'

/** What {@link bayWithEqualSides} reads the shared angle and depth from. */
export interface EqualSidesFrom {
  readonly face: BayFace
  /** The side whose angle and depth both sides take. */
  readonly side: 'start' | 'end'
}

/**
 * The bay whose two sides have the angle of the named side and the depth that side reads at the
 * face. Its stored width stays. A bow has no sides, so it is returned as given.
 */
export function bayWithEqualSides(
  bay: Bay,
  hostThickness: number,
  { face, side }: EqualSidesFrom,
): Bay {
  if (bayForm(bay) === 'bow') return bay
  const { sideDepths } = bayFaceMeasures(bay, hostThickness, face)
  const withOneAngle = withSideAngles(bay, sideAngles(bay)?.[side], undefined)
  return bayFromFaceMeasure(withOneDepth(withOneAngle), hostThickness, {
    face,
    measure: 'depth',
    value: sideDepths[side],
  })
}
