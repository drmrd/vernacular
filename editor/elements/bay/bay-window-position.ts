import {
  facetFaceSpans,
  facetLengths,
  facetJambs,
  type Bay,
  type BayFace,
  type BayFacetWindow,
  type FacetFaceSpan,
} from '../../../core'
import { leftSideEnd } from './bay-facet-names'

/** One facet of a bay, read along one face of its walls. */
export interface FacetAtFace {
  readonly bay: Bay
  /** The effective thickness of the host wall. */
  readonly hostThickness: number
  readonly face: BayFace
  /** 0 is the facet nearest the start of the host wall. */
  readonly facet: number
}

/**
 * The span of the facet face, the width of its window, and the middle of the clear span between
 * its posts, measured along the centerline from the end nearer the start of the host wall.
 */
function facetFrame({ bay, hostThickness, face, facet }: FacetAtFace, window: BayFacetWindow) {
  const length = facetLengths(bay)[facet] as number
  const span = facetFaceSpans(bay, hostThickness, face)[facet] as FacetFaceSpan
  const [startPost, endPost] = facetJambs(bay, facet)
  const clearSpan = length - startPost - endPost
  return { span, width: window.width ?? clearSpan, clearMiddle: startPost + clearSpan / 2 }
}

/** Millimeters from the left end of the facet face to the near edge of its window. */
export function windowPosition(at: FacetAtFace, window: BayFacetWindow): number {
  const { span, width, clearMiddle } = facetFrame(at, window)
  const middle = clearMiddle + (window.offset ?? 0)
  const middleFromTheLeft =
    leftSideEnd(at.bay) === 'start' ? middle - span.start : span.end - middle
  return middleFromTheLeft - width / 2
}

/** The offset that puts the near edge of the window this far from the left end of the face. */
export function windowOffset(at: FacetAtFace, window: BayFacetWindow, position: number): number {
  const { span, width, clearMiddle } = facetFrame(at, window)
  const middleFromTheLeft = position + width / 2
  const middle =
    leftSideEnd(at.bay) === 'start' ? middleFromTheLeft + span.start : span.end - middleFromTheLeft
  return middle - clearMiddle
}
