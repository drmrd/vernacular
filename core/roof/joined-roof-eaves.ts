import { subtractConvexPolygons } from '../geometry/convex-subtract'
import { distance, pointBetween } from '../geometry/point'
import { pointInPolygon } from '../geometry/polygon'
import { spanInside, type ConvexRegionSpan } from '../geometry/segment-convex-span'
import { segmentPartsOutside, type Segment, type SegmentSpan } from '../geometry/segment-parts'
import { LENGTH_TOLERANCE_MM, onOneLine } from '../geometry/tolerance'
import { dot, leftNormal, shift, subtract } from '../geometry/vector'
import type { Point } from '../model/types'
import { ROOF_LINE_SAMPLE_MM } from './joined-roof-lines'
import type { PlacedRoofBody } from './placed-roof-bodies'
import { atHeight, type RoofBody, type RoofPoint } from './roof-body'
import { roofEaves, type RoofEaveEnd, type RoofEaves, type RoofFascia } from './roof-eaves'
import { keepsShared } from './roof-hidden-regions'
import { regionsHiddenFrom } from './shared-gable-line'

type BoxFaces = Pick<RoofEaves, 'fascias' | 'eaveEnds'>

/**
 * Another body, with the fascias and the eave ends it has on its own, derived on first use and then
 * kept. Their heights are measured above the elevation of the body being cut, not the other body's
 * own.
 */
interface OtherBody extends PlacedRoofBody {
  boxFacesInCutFrame: () => BoxFaces
}

/** The convex regions where another body hides a level surface, and that body's place in the pass. */
interface HidingBody {
  order: number
  regions: Point[][]
  boxFacesInCutFrame: () => BoxFaces
}

/** The fascias and the eave ends that the body has on its own, moved up by `rise`. */
function boxFacesRaised(body: RoofBody, rise: number): BoxFaces {
  const { fascias, eaveEnds } = roofEaves(body)
  const raised = (corner: RoofPoint): RoofPoint => atHeight(corner, corner.height + rise)
  return {
    fascias: fascias.map((fascia) => ({
      ...fascia,
      bottom: fascia.bottom + rise,
      top: fascia.top + rise,
    })),
    eaveEnds: eaveEnds.map((eaveEnd) => {
      const [first, second, third, fourth] = eaveEnd.corners
      return {
        ...eaveEnd,
        corners: [raised(first), raised(second), raised(third), raised(fourth)],
      }
    }),
  }
}

/** How each other body hides the level surface at `height` above the body's elevation. */
function hidingBodiesAtLevel(
  placed: PlacedRoofBody,
  others: readonly OtherBody[],
  height: number,
): HidingBody[] {
  const plane = { base: placed.elevation + height, gradient: { x: 0, y: 0 } }
  return others.map((other) => ({
    order: other.order,
    regions: regionsHiddenFrom(placed, plane, other),
    boxFacesInCutFrame: other.boxFacesInCutFrame,
  }))
}

/** Whether the body holds the plan just outside the fascia, to the right of it, at the span's middle. */
function holdsOutside(body: HidingBody, { from, to }: RoofFascia, span: SegmentSpan): boolean {
  const middle = pointBetween(from, to, (span.from + span.to) / 2)
  const outside = shift(middle, leftNormal(from, to), -ROOF_LINE_SAMPLE_MM)
  return body.regions.some((region) => pointInPolygon(outside, region))
}

/**
 * The other fascia's ends as fractions along the fascia's line, when the two lie on one line. The
 * extent may lie wholly outside 0..1. Direction does not matter: a fascia facing the other way is
 * dealt with by `holdsOutside` before the extent is read.
 */
function extentAlong(fascia: RoofFascia, other: RoofFascia): SegmentSpan | undefined {
  if (!onOneLine(fascia.from, fascia.to, other.from, other.to)) return undefined
  const direction = subtract(fascia.to, fascia.from)
  const fractionAt = (point: Point): number =>
    dot(subtract(point, fascia.from), direction) / dot(direction, direction)
  const ends = [fractionAt(other.from), fractionAt(other.to)]
  return { from: Math.min(...ends), to: Math.max(...ends) }
}

/** Whether the two fascias share more than the tolerance of height; touching end to end is not. */
function overlapInHeight(fascia: RoofFascia, other: RoofFascia): boolean {
  return (
    Math.min(fascia.top, other.top) - Math.max(fascia.bottom, other.bottom) > LENGTH_TOLERANCE_MM
  )
}

/** The parts of the span where the body has a fascia of its own on the fascia's line and height. */
function spansSharedWith(fascia: RoofFascia, body: HidingBody, span: SegmentSpan): SegmentSpan[] {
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
function spansHiddenBy(fascia: RoofFascia, body: HidingBody, ownOrder: number): SegmentSpan[] {
  const hiddenParts = (span: ConvexRegionSpan): SegmentSpan[] => {
    if (!span.onSide || holdsOutside(body, fascia, span)) return [span]
    return keepsShared(body.order, ownOrder) ? spansSharedWith(fascia, body, span) : []
  }
  return body.regions
    .flatMap((region) => spanInside(fascia.from, fascia.to, region) ?? [])
    .flatMap(hiddenParts)
}

/** The parts of the fascia that no other body hides, cut on the level line at its top. */
function cutFascia(
  fascia: RoofFascia,
  bodies: readonly HidingBody[],
  ownOrder: number,
): RoofFascia[] {
  const hidden = bodies.flatMap((body) => spansHiddenBy(fascia, body, ownOrder))
  return segmentPartsOutside(fascia, hidden).map((part) => ({ ...fascia, ...part }))
}

/** The function with its result kept after the first call. */
function once<Value>(compute: () => Value): () => Value {
  let result: { value: Value } | undefined
  return () => {
    result ??= { value: compute() }
    return result.value
  }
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

/** An eave end with its bottom edge, which has the outside of the box to its right. */
interface EaveEndOnFoot {
  eaveEnd: RoofEaveEnd
  foot: Segment
}

/**
 * The spans of the foot that the body hides: those inside its regions and those on a side of one.
 * On a side, the body either closes the end from outside or has removed the box behind it. An end
 * that both bodies have closes one box under both roofs, so the body with the lower order keeps it
 * whole and the other gives it up.
 */
function footSpansHiddenBy(
  { eaveEnd, foot }: EaveEndOnFoot,
  body: HidingBody,
  ownOrder: number,
): SegmentSpan[] {
  if (body.boxFacesInCutFrame().eaveEnds.some((other) => isSameFace(eaveEnd, other))) {
    return keepsShared(body.order, ownOrder) ? [{ from: 0, to: 1 }] : []
  }
  return body.regions.flatMap((region) => spanInside(foot.from, foot.to, region) ?? [])
}

/**
 * The point of the edge from `start` to `end` over or under the plan point between them. At an end
 * it is that end exactly, so an end that nothing cuts does not change.
 */
function edgePointAt(start: RoofPoint, end: RoofPoint, point: Point): RoofPoint {
  const fraction = distance(start, point) / distance(start, end)
  return atHeight(point, start.height * (1 - fraction) + end.height * fraction)
}

/** The parts of the eave end that no other body hides, each with its corners in the same order. */
function cutEaveEnd(
  eaveEnd: RoofEaveEnd,
  bodies: readonly HidingBody[],
  ownOrder: number,
): RoofEaveEnd[] {
  const [first, second, third, fourth] = eaveEnd.corners
  const startsAtFoot = first.height < third.height
  const foot = startsAtFoot ? { from: first, to: second } : { from: third, to: fourth }
  const hidden = bodies.flatMap((body) => footSpansHiddenBy({ eaveEnd, foot }, body, ownOrder))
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

/**
 * The boxed eave of the body with the parts inside any other body removed, as described under
 * "Open questions", item 1, of docs/plans/2026-12-14-joined-roof-bodies.md.
 */
export function joinedRoofEaves(
  placed: PlacedRoofBody,
  others: readonly PlacedRoofBody[],
  eaves: RoofEaves,
): RoofEaves {
  const otherBodies = others.map((other) => ({
    ...other,
    boxFacesInCutFrame: once(() => boxFacesRaised(other.body, other.elevation - placed.elevation)),
  }))
  const bodiesByHeight = new Map<number, HidingBody[]>()
  const bodiesAt = (height: number): HidingBody[] => {
    const known = bodiesByHeight.get(height)
    if (known !== undefined) return known
    const bodies = hidingBodiesAtLevel(placed, otherBodies, height)
    bodiesByHeight.set(height, bodies)
    return bodies
  }
  const regionsAt = (height: number): Point[][] => bodiesAt(height).flatMap((body) => body.regions)
  return {
    ...eaves,
    soffits: eaves.soffits.flatMap((soffit) =>
      subtractConvexPolygons(soffit.corners, regionsAt(soffit.height)).map((corners) => ({
        ...soffit,
        corners,
      })),
    ),
    fascias: eaves.fascias.flatMap((fascia) =>
      cutFascia(fascia, bodiesAt(fascia.top), placed.order),
    ),
    eaveEnds: eaves.eaveEnds.flatMap((eaveEnd) =>
      cutEaveEnd(eaveEnd, bodiesAt(halfwayUpLowerSide(eaveEnd)), placed.order),
    ),
  }
}
