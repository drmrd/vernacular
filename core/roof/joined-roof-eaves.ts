import { subtractConvexPolygons } from '../geometry/convex-subtract'
import { distance, pointBetween } from '../geometry/point'
import { pointInPolygon } from '../geometry/polygon'
import { spanInside, type ConvexRegionSpan } from '../geometry/segment-convex-span'
import {
  segmentPartsOutside,
  spansOutside,
  type Segment,
  type SegmentSpan,
} from '../geometry/segment-parts'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { leftNormal, shift } from '../geometry/vector'
import type { Point } from '../model/types'
import {
  type BoxFaces,
  facesThatEndsGiveWayTo,
  footOf,
  fractionsAlong,
  partsNotCoveredBy,
  shareLineAndFacing,
} from './eave-ends-behind-faces'
import { ROOF_LINE_SAMPLE_MM } from './joined-roof-lines'
import { boxFacesRaised, type OtherBody, othersAround } from './other-roof-bodies'
import type { PlacedRoofBody } from './placed-roof-bodies'
import { atHeight, type RoofPoint } from './roof-body'
import type { RoofEaveEnd, RoofEaveEndCorners, RoofEaves, RoofFascia } from './roof-eaves'
import { keepsShared } from './roof-hidden-regions'

/** How far inside each end of a span its height is tested, as a part of the length of the span. */
const FULL_HEIGHT_TEST_INSET = 0.01

/** Whether the body holds the plan just outside the fascia, to the right of it, at the span's middle. */
function holdsOutside(body: OtherBody, { from, to, top }: RoofFascia, span: SegmentSpan): boolean {
  const middle = pointBetween(from, to, (span.from + span.to) / 2)
  const outside = shift(middle, leftNormal(from, to), -ROOF_LINE_SAMPLE_MM)
  return body.regionsAt(top).some((region) => pointInPolygon(outside, region))
}

/**
 * The other fascia's ends as fractions along the fascia's line, when the two lie on one line. The
 * extent may lie wholly outside 0..1. Direction does not matter: a fascia facing the other way is
 * dealt with by `holdsOutside` before the extent is read.
 */
function extentAlong(fascia: RoofFascia, other: RoofFascia): SegmentSpan | undefined {
  const fractions = fractionsAlong(fascia, other)
  if (fractions === undefined) return undefined
  const ends = [fractions.from, fractions.to]
  return { from: Math.min(...ends), to: Math.max(...ends) }
}

/** Whether the two fascias share more than the tolerance of height; touching end to end is not. */
function overlapInHeight(fascia: RoofFascia, other: RoofFascia): boolean {
  return (
    Math.min(fascia.top, other.top) - Math.max(fascia.bottom, other.bottom) > LENGTH_TOLERANCE_MM
  )
}

/** The parts of the span where the body has a fascia of its own on the fascia's line and height. */
function spansSharedWith(fascia: RoofFascia, body: OtherBody, span: SegmentSpan): SegmentSpan[] {
  return body
    .boxFacesInCutFrame()
    .fascias.filter((other) => overlapInHeight(fascia, other))
    .flatMap((other) => extentAlong(fascia, other) ?? [])
    .map((covered) => ({
      from: Math.max(span.from, covered.from),
      to: Math.min(span.to, covered.to),
    }))
    .filter((shared) => shared.from < shared.to)
}

/**
 * The spans of the fascia that the body hides: those inside its regions, and those on a side of
 * a region where the body holds the plan outside the fascia or, with a lower order, has its own
 * fascia on the eave line the two bodies share and keeps it, as it keeps the shared soffit.
 */
function spansHiddenBy(fascia: RoofFascia, body: OtherBody, ownOrder: number): SegmentSpan[] {
  const hiddenParts = (span: ConvexRegionSpan): SegmentSpan[] => {
    if (!span.onSide || holdsOutside(body, fascia, span)) return [span]
    return keepsShared(body.order, ownOrder) ? spansSharedWith(fascia, body, span) : []
  }
  return body
    .regionsAt(fascia.top)
    .flatMap((region) => spanInside(fascia.from, fascia.to, region) ?? [])
    .flatMap(hiddenParts)
}

/** The parts of the fascia that no other body hides, cut on the level line at its top. */
function cutFascia(
  fascia: RoofFascia,
  bodies: readonly OtherBody[],
  ownOrder: number,
): RoofFascia[] {
  const hidden = bodies
    .filter((body) => body.reaches(fascia))
    .flatMap((body) => spansHiddenBy(fascia, body, ownOrder))
  return segmentPartsOutside(fascia, hidden).map((part) => ({ ...fascia, ...part }))
}

/**
 * The height halfway up the lower upright side of the eave end. It is under the roof surface along
 * the whole end, however steep the roof is.
 */
function halfwayUpLowerSide({ corners: [first, second, third, fourth] }: RoofEaveEnd): number {
  return Math.min(first.height + fourth.height, second.height + third.height) / 2
}

/** Whether the two eave ends are one face, corner for corner. */
function isSameFace(first: RoofEaveEnd, second: RoofEaveEnd): boolean {
  return first.corners.every((corner, index) => {
    const other = second.corners[index] ?? corner
    const rise = other.height - corner.height
    return Math.hypot(distance(corner, other), rise) <= LENGTH_TOLERANCE_MM
  })
}

/**
 * The spans of the foot where the body has an eave end of its own. An end of the body that faces the
 * other way or lies past the foot on its line gives a reversed span.
 */
function spansWithOwnEnd(foot: Segment, body: OtherBody): SegmentSpan[] {
  return body
    .boxFacesInCutFrame()
    .eaveEnds.flatMap((other) => fractionsAlong(foot, footOf(other.corners)) ?? [])
    .map((end) => ({ from: Math.max(0, end.from), to: Math.min(1, end.to) }))
}

/**
 * The point of the edge from `start` to `end` over or under the plan point between them. At an end
 * it is that end exactly, so an end that nothing cuts does not change.
 */
function edgePointAt(start: RoofPoint, end: RoofPoint, point: Point): RoofPoint {
  const fraction = distance(start, point) / distance(start, end)
  return atHeight(point, start.height * (1 - fraction) + end.height * fraction)
}

/**
 * Whether the body hides the eave end over its full height at the fraction of its foot: just above
 * the bottom edge and just below the top edge.
 */
function holdsFullHeightAt(body: OtherBody, eaveEnd: RoofEaveEnd, fraction: number): boolean {
  const [first, second, third, fourth] = eaveEnd.corners
  const foot = footOf(eaveEnd.corners)
  const point = pointBetween(foot.from, foot.to, fraction)
  const edgeHeights = [
    edgePointAt(first, second, point).height,
    edgePointAt(fourth, third, point).height,
  ]
  const holdsAt = (height: number): boolean =>
    body.regionsAt(height).some((region) => {
      const held = spanInside(foot.from, foot.to, region)
      return held !== undefined && held.from <= fraction && fraction <= held.to
    })
  return (
    holdsAt(Math.min(...edgeHeights) + ROOF_LINE_SAMPLE_MM) &&
    holdsAt(Math.max(...edgeHeights) - ROOF_LINE_SAMPLE_MM)
  )
}

/**
 * Whether the body hides the eave end over its full height near both ends of the span. The edges of
 * the eave end are straight and the regions are convex, so the body then hides what lies between.
 */
function holdsFullHeight(body: OtherBody, eaveEnd: RoofEaveEnd, span: SegmentSpan): boolean {
  const inset = (span.to - span.from) * FULL_HEIGHT_TEST_INSET
  return [span.from + inset, span.to - inset].every((fraction) =>
    holdsFullHeightAt(body, eaveEnd, fraction),
  )
}

/**
 * The spans that lie in no `hidden` one, each of them once. The regions of a body overlap, so many
 * spans come from several of them, and the test of the full height is the slow part of a cut.
 */
function withoutRepeats<Span extends SegmentSpan>(
  spans: readonly Span[],
  hidden: readonly SegmentSpan[],
): Span[] {
  const liesIn = (span: SegmentSpan, other: SegmentSpan): boolean =>
    other.from <= span.from && span.to <= other.to
  return spans.filter(
    (span, index) =>
      !hidden.some((other) => liesIn(span, other)) &&
      spans.findIndex(({ from, to }) => from === span.from && to === span.to) === index,
  )
}

/**
 * The spans of the eave end's foot that the body hides: those inside its regions, and those on a
 * side of one where it covers the full height of the end. There it closes the end from outside or
 * has removed the box behind it. A body that covers only the lower part leaves the box open above
 * it, so the end stays. The end also stays where the body has an end of its own at another height:
 * the two close one opening together, so neither hides the other. An end that both bodies have
 * closes one box under both roofs, so the body with the lower order keeps it whole and the other
 * gives it up.
 */
function footSpansHiddenBy(eaveEnd: RoofEaveEnd, body: OtherBody, ownOrder: number): SegmentSpan[] {
  if (body.boxFacesInCutFrame().eaveEnds.some((other) => isSameFace(eaveEnd, other))) {
    return keepsShared(body.order, ownOrder) ? [{ from: 0, to: 1 }] : []
  }
  const foot = footOf(eaveEnd.corners)
  const spans = body
    .regionsAt(halfwayUpLowerSide(eaveEnd))
    .flatMap((region) => spanInside(foot.from, foot.to, region) ?? [])
  const inside = spans.filter(({ onSide }) => !onSide)
  const partsBeside = ({ from, to }: ConvexRegionSpan): SegmentSpan[] => {
    const outsideSpan = [
      { from: 0, to: from },
      { from: to, to: 1 },
    ]
    // A reversed span takes nothing away here, so an end that faces the other way keeps nothing.
    return spansOutside(foot, [...outsideSpan, ...spansWithOwnEnd(foot, body)])
  }
  const beside = spans.filter(({ onSide }) => onSide)
  const partsAtFullHeight = withoutRepeats(beside, inside)
    .flatMap(partsBeside)
    .filter((part) => holdsFullHeight(body, eaveEnd, part))
  return [...inside, ...partsAtFullHeight]
}

/** The parts of the eave end that no other body hides, each with its corners in the same order. */
function cutEaveEnd(
  eaveEnd: RoofEaveEnd,
  bodies: readonly OtherBody[],
  ownOrder: number,
): RoofEaveEnd[] {
  const [first, second, third, fourth] = eaveEnd.corners
  const foot = footOf(eaveEnd.corners)
  const startsAtFoot = foot.from === first
  const hidden = bodies
    .filter((body) => body.reaches(foot))
    .flatMap((body) => footSpansHiddenBy(eaveEnd, body, ownOrder))
  return segmentPartsOutside(foot, hidden).map(({ from, to }) => {
    const [start, end] = startsAtFoot ? [from, to] : [to, from]
    return {
      ...eaveEnd,
      corners: [
        edgePointAt(first, second, start),
        edgePointAt(first, second, end),
        edgePointAt(fourth, third, end),
        edgePointAt(fourth, third, start),
      ],
    }
  })
}

/** The fascias and the eave ends of the body with the parts inside any other body removed. */
function cutBoxFaces(
  { order }: PlacedRoofBody,
  others: readonly OtherBody[],
  { fascias, eaveEnds }: BoxFaces,
): BoxFaces {
  return {
    fascias: fascias.flatMap((fascia) => cutFascia(fascia, others, order)),
    eaveEnds: eaveEnds.flatMap((eaveEnd) => cutEaveEnd(eaveEnd, others, order)),
  }
}

/** The boxed eave of the body with the parts inside any other body removed. */
function cutEaves(
  placed: PlacedRoofBody,
  others: readonly OtherBody[],
  eaves: RoofEaves,
): RoofEaves {
  const regionsAt = (height: number): Point[][] =>
    others.flatMap((other) => other.regionsAt(height))
  return {
    ...eaves,
    soffits: eaves.soffits.flatMap((soffit) =>
      subtractConvexPolygons(soffit.corners, regionsAt(soffit.height)).map((corners) => ({
        ...soffit,
        corners,
      })),
    ),
    ...cutBoxFaces(placed, others, eaves),
  }
}

/**
 * The fascias and the returns that the other bodies keep, from each body that has one on the line of
 * an `end`. What a body keeps, and not what it has on its own, closes the opening in place of the end.
 */
function facesKeptOnLinesOf(
  ends: readonly RoofEaveEnd[],
  placed: PlacedRoofBody,
  others: readonly OtherBody[],
): RoofEaveEndCorners[] {
  if (ends.length === 0) return []
  return others
    .filter((other) =>
      facesThatEndsGiveWayTo(other.boxFacesInCutFrame()).some((face) =>
        ends.some((end) => shareLineAndFacing(end.corners, face)),
      ),
    )
    .flatMap((other) => {
      const rest = [placed, ...others].filter(({ order }) => order !== other.order)
      const { fascias, eaveEnds } = other.ownEaves()
      const returns = eaveEnds.filter(({ kind }) => kind === 'return')
      const kept = cutBoxFaces(other, othersAround(other, rest), { fascias, eaveEnds: returns })
      return facesThatEndsGiveWayTo(boxFacesRaised(kept, other.elevation - placed.elevation))
    })
}

/**
 * The boxed eave of the body with the parts inside any other body removed, as described under
 * "Open questions", item 1, of docs/plans/2026-12-14-joined-roof-bodies.md. An `end` also gives up
 * the part where a fascia or a return of another body lies on it, so one face closes each spot.
 */
export function joinedRoofEaves(
  placed: PlacedRoofBody,
  others: readonly PlacedRoofBody[],
  eaves: RoofEaves,
): RoofEaves {
  const otherBodies = othersAround(placed, others)
  const cut = cutEaves(placed, otherBodies, eaves)
  const ends = cut.eaveEnds.filter(({ kind }) => kind === 'end')
  const faces = facesKeptOnLinesOf(ends, placed, otherBodies)
  return {
    ...cut,
    eaveEnds: cut.eaveEnds.flatMap((eaveEnd) =>
      eaveEnd.kind === 'end' ? partsNotCoveredBy(eaveEnd, faces) : [eaveEnd],
    ),
  }
}
