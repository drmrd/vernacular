import {
  bayFaceMeasures,
  facetLengths,
  jambOf,
  type Bay,
  type BayFace,
  type BayFacetWindow,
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

/** From the left end of the facet face to the near edge of the window when it is centered. */
function centeredPosition(
  { bay, hostThickness, face, facet }: FacetAtFace,
  window: BayFacetWindow,
): number {
  const faceLength = bayFaceMeasures(bay, hostThickness, face).facetLengths[facet] as number
  const facetLength = facetLengths(bay)[facet] as number
  const width = window.width ?? facetLength - 2 * jambOf(bay)
  return (faceLength - width) / 2
}

/** 1 when the left end of a facet is the end nearer the end of the host wall, else -1. */
function towardTheWallEnd(bay: Bay): number {
  return leftSideEnd(bay) === 'start' ? 1 : -1
}

/** Millimeters from the left end of the facet face to the near edge of its window. */
export function windowPosition(at: FacetAtFace, window: BayFacetWindow): number {
  return centeredPosition(at, window) + towardTheWallEnd(at.bay) * (window.offset ?? 0)
}

/** The offset that puts the near edge of the window this far from the left end of the face. */
export function windowOffset(at: FacetAtFace, window: BayFacetWindow, position: number): number {
  return towardTheWallEnd(at.bay) * (position - centeredPosition(at, window))
}
