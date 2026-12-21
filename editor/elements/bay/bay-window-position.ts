import {
  facetFaceSpans,
  facetLengths,
  jambOf,
  windowWidthOnFacet,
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

/** The centerline length of the facet, the span of its face, and the width of its window. */
function facetFrame({ bay, hostThickness, face, facet }: FacetAtFace, window: BayFacetWindow) {
  const length = facetLengths(bay)[facet] as number
  const span = facetFaceSpans(bay, hostThickness, face)[facet] as FacetFaceSpan
  const width = windowWidthOnFacet(window, length, jambOf(bay))
  return { length, span, width }
}

/** Millimeters from the left end of the facet face to the near edge of its window. */
export function windowPosition(at: FacetAtFace, window: BayFacetWindow): number {
  const { length, span, width } = facetFrame(at, window)
  const middle = length / 2 + (window.offset ?? 0)
  const middleFromTheLeft =
    leftSideEnd(at.bay) === 'start' ? middle - span.start : span.end - middle
  return middleFromTheLeft - width / 2
}

/** The offset that puts the near edge of the window this far from the left end of the face. */
export function windowOffset(at: FacetAtFace, window: BayFacetWindow, position: number): number {
  const { length, span, width } = facetFrame(at, window)
  const middleFromTheLeft = position + width / 2
  const middle =
    leftSideEnd(at.bay) === 'start' ? middleFromTheLeft + span.start : span.end - middleFromTheLeft
  return middle - length / 2
}
