import { toRadians } from '../environment/angle-units'
import type { Bay } from '../model/bay'
import { facetLengths, sideAngles } from './bay-facets'

/** The side of its walls that a bay is measured along: outside the house, or inside the room. */
export type BayFace = 'outer' | 'inner'

/** What a tape along one face of a bay reads, in millimeters. */
export interface BayFaceMeasures {
  /** Between the two corners where the faces of the sides meet the face of the host wall. */
  readonly width: number
  /** From the face of the host wall to the face of the front. */
  readonly depth: number
  /** The length of each facet, from the one nearest the start of the host wall. */
  readonly facetLengths: number[]
}

const SQUARE_DEGREES = 90

/**
 * How far past the centerlines, along the host wall, the outer face of a side meets the outer face
 * of the wall. It is the corner that the wall footprints miter.
 */
function cornerReach(sideAngle: number | undefined, hostHalf: number, facetHalf: number): number {
  const angle = toRadians(sideAngle ?? SQUARE_DEGREES)
  return (facetHalf - hostHalf * Math.cos(angle)) / Math.sin(angle)
}

/** The bay whose centerlines run where the chosen face of the given bay runs. */
export function bayAtFace(bay: Bay, hostThickness: number, face: BayFace): Bay {
  const hostHalf = hostThickness / 2
  const facetHalf = (bay.wallThickness ?? hostThickness) / 2
  const angles = sideAngles(bay)
  const reach =
    cornerReach(angles?.start, hostHalf, facetHalf) + cornerReach(angles?.end, hostHalf, facetHalf)
  const outward = face === 'outer' ? 1 : -1
  return {
    ...bay,
    width: bay.width + outward * reach,
    depth: bay.depth + outward * (facetHalf - hostHalf),
  }
}

/** Where one face of a facet starts and ends, in millimeters from the start of its centerline. */
export interface FacetFaceSpan {
  readonly start: number
  readonly end: number
}

/** How far inside the end of its centerline the chosen face of a side meets the host wall. */
function hostCornerInset(sideAngle: number | undefined, hostHalf: number, facetHalf: number) {
  const angle = toRadians(sideAngle ?? SQUARE_DEGREES)
  return (hostHalf - facetHalf * Math.cos(angle)) / Math.sin(angle)
}

/** How far past the end of its centerline the outer face of a facet reaches at a front corner. */
function frontCornerReach(sideAngle: number | undefined, facetHalf: number): number {
  return facetHalf * Math.tan(toRadians(sideAngle ?? SQUARE_DEGREES) / 2)
}

/** The span of one face of each facet, from the one nearest the start of the host wall. */
export function facetFaceSpans(bay: Bay, hostThickness: number, face: BayFace): FacetFaceSpan[] {
  const hostHalf = hostThickness / 2
  const facetHalf = (bay.wallThickness ?? hostThickness) / 2
  const angles = sideAngles(bay)
  const outward = face === 'outer' ? 1 : -1
  const cornerInsets = [
    hostCornerInset(angles?.start, hostHalf, facetHalf),
    -frontCornerReach(angles?.start, facetHalf),
    -frontCornerReach(angles?.end, facetHalf),
    hostCornerInset(angles?.end, hostHalf, facetHalf),
  ].map((inset) => outward * inset)
  return facetLengths(bay).map((length, facet) => ({
    start: cornerInsets[facet] as number,
    end: length - (cornerInsets[facet + 1] as number),
  }))
}

/** The measures of a bay along one face of its walls, with the host wall as thick as given. */
export function bayFaceMeasures(bay: Bay, hostThickness: number, face: BayFace): BayFaceMeasures {
  const atFace = bayAtFace(bay, hostThickness, face)
  return { width: atFace.width, depth: atFace.depth, facetLengths: facetLengths(atFace) }
}
