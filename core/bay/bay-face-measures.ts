import { toRadians } from '../environment/angle-units'
import type { Bay } from '../model/bay'
import {
  bayForm,
  centerlineDepths,
  facetLengths,
  frontCornerTurns,
  sideAngles,
  SQUARE_DEGREES,
} from './bay-facets'
import { bowArc, bowFacetLength, bowSegmentCount } from './bow-arc'

/** The side of its walls that a bay is measured along: outside the house, or inside the room. */
export type BayFace = 'outer' | 'inner'

/** What a tape along one face of a bay reads, in millimeters. */
export interface BayFaceMeasures {
  /** Between the two corners where the faces of the sides meet the face of the host wall. */
  readonly width: number
  /** From the face of the host wall to the face of the front, at the deeper side. */
  readonly depth: number
  /** The same at each side. Equal for a bay with one depth; a bow gives its depth twice. */
  readonly sideDepths: { readonly start: number; readonly end: number }
  /** The length of each facet, from the one nearest the start of the host wall. */
  readonly facetLengths: number[]
}

/**
 * How far past the centerlines, along the host wall, the outer face of a side meets the outer face
 * of the wall. It is the corner that the wall footprints miter.
 */
function cornerReach(sideAngle: number | undefined, hostHalf: number, facetHalf: number): number {
  const angle = toRadians(sideAngle ?? SQUARE_DEGREES)
  return (facetHalf - hostHalf * Math.cos(angle)) / Math.sin(angle)
}

/** How far past the end of its centerline the outer face of a facet reaches at a front corner. */
function frontCornerReach(turnDegrees: number, facetHalf: number): number {
  return facetHalf * Math.tan(toRadians(turnDegrees) / 2)
}

/** How far out from its centerline corner, square to the host wall, the outer front corner lies. */
function frontCornerRise(sideAngle: number | undefined, turnDegrees: number, facetHalf: number) {
  const angle = toRadians(sideAngle ?? SQUARE_DEGREES)
  return facetHalf * Math.cos(angle) + frontCornerReach(turnDegrees, facetHalf) * Math.sin(angle)
}

/**
 * The bay whose centerlines run where the chosen face of the given bay runs. The result stores
 * `endDepth` exactly when the given bay does.
 */
export function bayAtFace(bay: Bay, hostThickness: number, face: BayFace): Bay {
  const hostHalf = hostThickness / 2
  const facetHalf = (bay.wallThickness ?? hostThickness) / 2
  const angles = sideAngles(bay)
  const reach =
    cornerReach(angles?.start, hostHalf, facetHalf) + cornerReach(angles?.end, hostHalf, facetHalf)
  const outward = face === 'outer' ? 1 : -1
  const width = bay.width + outward * reach
  if (bay.endDepth === undefined) {
    return { ...bay, width, depth: bay.depth + outward * (facetHalf - hostHalf) }
  }
  const depths = centerlineDepths(bay)
  const turns = frontCornerTurns(bay)
  const startRise = frontCornerRise(angles?.start, turns.start, facetHalf)
  const endRise = frontCornerRise(angles?.end, turns.end, facetHalf)
  return {
    ...bay,
    width,
    depth: depths.start + outward * (startRise - hostHalf),
    endDepth: depths.end + outward * (endRise - hostHalf),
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

/**
 * The degrees that miter each front corner. The front of a bay with one depth runs along the host
 * wall, so each side turns by its own angle there, also while the sides cross.
 */
function frontMiterTurns(bay: Bay): { readonly start: number; readonly end: number } {
  if (bay.endDepth !== undefined) return frontCornerTurns(bay)
  const angles = sideAngles(bay)
  return { start: angles?.start ?? SQUARE_DEGREES, end: angles?.end ?? SQUARE_DEGREES }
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
  const turns = frontMiterTurns(bay)
  const outward = face === 'outer' ? 1 : -1
  const cornerInsets = [
    hostCornerInset(angles?.start, hostHalf, facetHalf),
    -frontCornerReach(turns.start, facetHalf),
    -frontCornerReach(turns.end, facetHalf),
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
    sideDepths: { start: depth, end: depth },
    facetLengths: bowFacetFaceSpans(bay, frame).map(({ start, end }) => end - start),
  }
}

/** The measures of a bay along one face of its walls, with the host wall as thick as given. */
export function bayFaceMeasures(bay: Bay, hostThickness: number, face: BayFace): BayFaceMeasures {
  if (bayForm(bay) === 'bow') return bowFaceMeasures(bay, hostThickness, face)
  const atFace = bayAtFace(bay, hostThickness, face)
  const sideDepths = centerlineDepths(atFace)
  return {
    width: atFace.width,
    depth: Math.max(sideDepths.start, sideDepths.end),
    sideDepths,
    facetLengths: facetLengths(atFace),
  }
}
