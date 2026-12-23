import { subtractConvexPolygons } from '../geometry/convex-subtract'
import { distance, pointBetween } from '../geometry/point'
import { pointInPolygon } from '../geometry/polygon'
import {
  spanInside,
  type ConvexRegionSpan,
  type SegmentSpan,
} from '../geometry/segment-convex-span'
import {
  LENGTH_TOLERANCE_MM,
  onOneLine,
  snapToDerivedGrid,
  snappedPointBetween,
} from '../geometry/tolerance'
import { dot, leftNormal, shift, subtract } from '../geometry/vector'
import type { Point } from '../model/types'
import { ROOF_LINE_SAMPLE_MM } from './joined-roof-lines'
import type { PlacedRoofBody } from './placed-roof-bodies'
import type { RoofPoint } from './roof-body'
import { roofEaves, type RoofEaveEnd, type RoofEaves, type RoofFascia } from './roof-eaves'
import { keepsShared } from './roof-hidden-regions'
import { regionsHiddenFrom } from './shared-gable-line'

/**
 * Another body, with the fascias it has on its own, derived on first use and then kept. Their
 * heights are measured above the elevation of the body being cut, not the other body's own.
 */
interface OtherBody extends PlacedRoofBody {
  fasciasInCutFrame: () => RoofFascia[]
}

/** The convex regions where another body hides a level surface, and that body's place in the pass. */
interface HidingBody {
  order: number
  regions: Point[][]
  fasciasInCutFrame: () => RoofFascia[]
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
    fasciasInCutFrame: other.fasciasInCutFrame,
  }))
}

/** Whether the body holds the plan just outside the fascia, to the right of it, at the span's middle. */
function holdsOutside(body: HidingBody, fascia: RoofFascia, span: SegmentSpan): boolean {
  const fraction = (span.from + span.to) / 2
  const middle = pointBetween(fascia.from, fascia.to, fraction)
  const outside = shift(middle, leftNormal(fascia.from, fascia.to), -ROOF_LINE_SAMPLE_MM)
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
    .fasciasInCutFrame()
    .filter((other) => overlapInHeight(fascia, other))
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

/**
 * The spans of the segment outside the hidden spans. A span within the tolerance, measured on the
 * derived grid the cut ends snap to, is ignored: a corner that grazes the line does not cut it.
 */
function spansOutside(from: Point, to: Point, hiddenSpans: readonly SegmentSpan[]): SegmentSpan[] {
  const length = distance(from, to)
  const longerThanTolerance = (span: SegmentSpan): boolean =>
    snapToDerivedGrid((span.to - span.from) * length) > LENGTH_TOLERANCE_MM
  const hidden = hiddenSpans
    .filter(longerThanTolerance)
    .sort((first, second) => first.from - second.from)
  const spans: SegmentSpan[] = []
  let start = 0
  for (const span of hidden) {
    spans.push({ from: start, to: span.from })
    start = Math.max(start, span.to)
  }
  spans.push({ from: start, to: 1 })
  return spans.filter(longerThanTolerance)
}

/** The cut end at the fraction; the fascia's own ends stay as they are, not snapped to the grid. */
function pointAt(from: Point, to: Point, fraction: number): Point {
  if (fraction === 0) return from
  if (fraction === 1) return to
  return snappedPointBetween(from, to, fraction)
}

/** The parts of the fascia that no other body hides, cut on the level line at its top. */
function cutFascia(
  fascia: RoofFascia,
  bodies: readonly HidingBody[],
  ownOrder: number,
): RoofFascia[] {
  const hidden = bodies.flatMap((body) => spansHiddenBy(fascia, body, ownOrder))
  return spansOutside(fascia.from, fascia.to, hidden).map((span) => ({
    ...fascia,
    from: pointAt(fascia.from, fascia.to, span.from),
    to: pointAt(fascia.from, fascia.to, span.to),
  }))
}

/** The function with its result kept after the first call. */
function once<Value>(compute: () => Value): () => Value {
  let result: { value: Value } | undefined
  return () => {
    result ??= { value: compute() }
    return result.value
  }
}

/** An upright quad that closes an eave box or a trough. */
type UprightQuad = Pick<RoofEaveEnd, 'corners'>

/** The middle of the quad, the mean of its corners. */
function quadMiddle({ corners }: UprightQuad): RoofPoint {
  const mean = (coordinate: (corner: RoofPoint) => number): number =>
    corners.reduce((sum, corner) => sum + coordinate(corner), 0) / corners.length
  return {
    x: mean((corner) => corner.x),
    y: mean((corner) => corner.y),
    height: mean((corner) => corner.height),
  }
}

/** Whether the middle of the quad lies in a region hidden at its height. */
export function liesInside(quad: UprightQuad, regionsAt: (height: number) => Point[][]): boolean {
  const middle = quadMiddle(quad)
  return regionsAt(middle.height).some((region) => pointInPolygon(middle, region))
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
    fasciasInCutFrame: once(() =>
      roofEaves(other.body).fascias.map((fascia) => ({
        ...fascia,
        bottom: fascia.bottom + other.elevation - placed.elevation,
        top: fascia.top + other.elevation - placed.elevation,
      })),
    ),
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
    eaveEnds: eaves.eaveEnds.filter((eaveEnd) => !liesInside(eaveEnd, regionsAt)),
  }
}
