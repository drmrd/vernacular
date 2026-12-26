import type { Bay } from '../model/bay'
import type { Rejection } from '../model/rejection'
import { bayFaceMeasures } from './bay-face-measures'
import { bayForm } from './bay-facets'
import { bayFromFaceMeasure, type TypedBayMeasure } from './bay-from-face-measure'
import { BAY_MESSAGES } from './bay-messages'
import { bayRejection } from './bay-rejection'

/** How far from the typed length a bow may read and still be the bow that was asked for. */
const MAX_BOW_MISS_MM = 1

/**
 * The bay that reads the typed value at that face, or the rejection of a width or a depth that no
 * bow on the wall can have. The other bay rules are not checked here.
 */
export function bayFromTypedMeasure(
  bay: Bay,
  hostThickness: number,
  typed: TypedBayMeasure,
): { readonly bay: Bay } | { readonly rejection: Rejection } {
  const { face, measure, value } = typed
  const solved = bayFromFaceMeasure(bay, hostThickness, typed)
  if (bayForm(bay) !== 'bow' || (measure !== 'width' && measure !== 'depth')) return { bay: solved }
  const miss = Math.abs(bayFaceMeasures(solved, hostThickness, face)[measure] - value)
  // A solve that runs away can read NaN, which is no match either.
  const isMatch = miss <= MAX_BOW_MISS_MM
  return isMatch ? { bay: solved } : { rejection: bayRejection(BAY_MESSAGES.noBowOfThatSize) }
}
