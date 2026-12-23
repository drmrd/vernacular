import { toRadians } from '../environment/angle-units'
import type { Bay } from '../model/bay'
import { bayForm, facetLengths, sideAngles } from './bay-facets'
import { bowArc, bowFacetLength, bowSegmentCount } from './bow-arc'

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

/** What the spans and the measures of one face of a bow are worked out from. Angles in radians. */
interface BowFaceFrame {
  readonly hostHalf: number
  readonly facetHalf: number
  readonly radius: number
  /** Between one facet and the next. */
  readonly turn: number
  /** Between the host wall and the chord of an end facet. */
  readonly endAngle: number
  /** 1 at the outer face, -1 at the inner face. */
  readonly outward: number
}

function bowFaceFrame(bay: Bay, hostThickness: number, face: BayFace): BowFaceFrame {
  const { radius, halfAngle, turn } = bowArc(bay)
  return {
    hostHalf: hostThickness / 2,
    facetHalf: (bay.wallThickness ?? hostThickness) / 2,
    radius,
    turn,
    endAngle: halfAngle - turn / 2,
    outward: face === 'outer' ? 1 : -1,
  }
}

/**
 * The spans of one face of the facets of a bow. Each end facet meets the host wall at the angle of
 * its chord, and each facet turns from the one before it by the same angle.
 */
function bowFacetFaceSpans(bay: Bay, frame: BowFaceFrame): FacetFaceSpan[] {
  const { hostHalf, facetHalf, turn, endAngle, outward } = frame
  const hostInset = (outward * (hostHalf - facetHalf * Math.cos(endAngle))) / Math.sin(endAngle)
  const turnInset = -outward * facetHalf * Math.tan(turn / 2)
  const length = bowFacetLength(bay)
  const count = bowSegmentCount(bay)
  return Array.from({ length: count }, (_, facet) => ({
    start: facet === 0 ? hostInset : turnInset,
    end: length - (facet === count - 1 ? hostInset : turnInset),
  }))
}

/** The span of one face of each facet, from the one nearest the start of the host wall. */
export function facetFaceSpans(bay: Bay, hostThickness: number, face: BayFace): FacetFaceSpan[] {
  if (bayForm(bay) === 'bow') return bowFacetFaceSpans(bay, bowFaceFrame(bay, hostThickness, face))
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

/**
 * The measures of a bow along one face. The depth is taken at the middle facet for an odd count,
 * and at the middle corner for an even count, which the face reaches past its centerline.
 */
function bowFaceMeasures(bay: Bay, hostThickness: number, face: BayFace): BayFaceMeasures {
  const frame = bowFaceFrame(bay, hostThickness, face)
  const { hostHalf, facetHalf, radius, turn, endAngle, outward } = frame
  const endReach = (outward * (facetHalf - hostHalf * Math.cos(endAngle))) / Math.sin(endAngle)
  const isOdd = bowSegmentCount(bay) % 2 === 1
  const depth = isOdd
    ? bay.depth - radius * (1 - Math.cos(turn / 2)) + outward * (facetHalf - hostHalf)
    : bay.depth + outward * (facetHalf / Math.cos(turn / 2) - hostHalf)
  return {
    width: bay.width + 2 * endReach,
    depth,
    facetLengths: bowFacetFaceSpans(bay, frame).map(({ start, end }) => end - start),
  }
}

/** The measures of a bay along one face of its walls, with the host wall as thick as given. */
export function bayFaceMeasures(bay: Bay, hostThickness: number, face: BayFace): BayFaceMeasures {
  if (bayForm(bay) === 'bow') return bowFaceMeasures(bay, hostThickness, face)
  const atFace = bayAtFace(bay, hostThickness, face)
  return { width: atFace.width, depth: atFace.depth, facetLengths: facetLengths(atFace) }
}
