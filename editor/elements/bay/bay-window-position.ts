import {
  facetClearSpan,
  facetFaceSpans,
  facetLengths,
  fittedWindow,
  LENGTH_TOLERANCE_MM,
  type Bay,
  type BayFace,
  type BayFacetWindow,
  type FacetClearSpan,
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

/** The drawn window of a facet, the face of the facet, and the clear span between its posts. */
interface FacetFrame {
  readonly span: FacetFaceSpan
  readonly clear: FacetClearSpan
  /** The middle and the width of the window as it is drawn, whatever the bay stores for it. */
  readonly drawn: NonNullable<ReturnType<typeof fittedWindow>>
}

/**
 * The lengths of a facet and its drawn window, measured along the centerline from the end nearer
 * the start of the host wall. Undefined when the facet is too short to draw the window.
 */
function facetFrame(
  { bay, hostThickness, face, facet }: FacetAtFace,
  window: BayFacetWindow,
): FacetFrame | undefined {
  const length = facetLengths(bay)[facet] as number
  const span = facetFaceSpans(bay, hostThickness, face)[facet] as FacetFaceSpan
  const clear = facetClearSpan({ bay, hostThickness }, facet, length)
  const drawn = fittedWindow(window, clear)
  return drawn && { span, clear, drawn }
}

/**
 * Millimeters from the left end of the facet face to the near edge of its drawn window, or
 * undefined when the facet draws no window.
 */
export function windowPosition(at: FacetAtFace, window: BayFacetWindow): number | undefined {
  const frame = facetFrame(at, window)
  if (frame === undefined) return undefined
  const { span, drawn } = frame
  const middleFromTheLeft =
    leftSideEnd(at.bay) === 'start' ? drawn.position - span.start : span.end - drawn.position
  return middleFromTheLeft - drawn.width / 2
}

/**
 * The offset that puts the near edge of the drawn window this far from the left end of the face.
 * Undefined when the facet draws no window, or when its window cannot stand there.
 */
export function windowOffset(
  at: FacetAtFace,
  window: BayFacetWindow,
  position: number,
): number | undefined {
  const frame = facetFrame(at, window)
  if (frame === undefined) return undefined
  const { span, clear, drawn } = frame
  const middleFromTheLeft = position + drawn.width / 2
  const middle =
    leftSideEnd(at.bay) === 'start' ? middleFromTheLeft + span.start : span.end - middleFromTheLeft
  const offset = middle - clear.middle
  const slack = (clear.width - drawn.width) / 2
  return Math.abs(offset) <= slack + LENGTH_TOLERANCE_MM ? offset : undefined
}
