import { halfPlaneLeftOf } from '../geometry/convex-clip'
import { convexHull } from '../geometry/convex-hull'
import { nextOf } from '../geometry/convex-loop-rules'
import { distance } from '../geometry/point'
import { pointInPolygon } from '../geometry/polygon'
import { subtractConvexPolygons } from '../geometry/convex-subtract'
import { LENGTH_TOLERANCE_MM, snapToDerivedGrid } from '../geometry/tolerance'
import { dot, leftNormal, shift } from '../geometry/vector'
import type { Point } from '../model/types'
import { ROOF_LINE_SAMPLE_MM } from './joined-roof-lines'
import type { PlacedRoofBody } from './placed-roof-bodies'
import type { RoofEaves, RoofFascia } from './roof-eaves'
import { hiddenRegions } from './roof-hidden-regions'

/** The convex regions where another body hides a level surface, and that body's place in the pass. */
interface HidingBody {
  order: number
  regions: Point[][]
}

/** How each other body hides the level surface at `height` above the body's elevation. */
function hidingBodiesAtLevel(
  placed: PlacedRoofBody,
  others: readonly PlacedRoofBody[],
  height: number,
): HidingBody[] {
  const surface = {
    plane: { base: placed.elevation + height, gradient: { x: 0, y: 0 } },
    order: placed.order,
  }
  return others.map((other) => ({ order: other.order, regions: hiddenRegions(surface, other) }))
}

/** A part of a segment, as fractions of its length from its start. */
interface Span {
  from: number
  to: number
}

/** A span of a segment in a convex region, and whether the segment lies on a side of the region. */
interface RegionSpan extends Span {
  onSide: boolean
}

/** The span of the segment that lies in the convex region, inside it or on one of its sides. */
function spanInside(from: Point, to: Point, region: readonly Point[]): RegionSpan | undefined {
  const hull = convexHull(region)
  const span = { from: 0, to: 1, onSide: false }
  for (const [index, corner] of hull.entries()) {
    const side = halfPlaneLeftOf(corner, nextOf(hull, index, corner))
    const normalLength = Math.hypot(side.normal.x, side.normal.y)
    const atFrom = (dot(from, side.normal) - side.offset) / normalLength
    const atTo = (dot(to, side.normal) - side.offset) / normalLength
    if (Math.max(Math.abs(atFrom), Math.abs(atTo)) <= LENGTH_TOLERANCE_MM) {
      span.onSide = true
      continue
    }
    if (Math.max(atFrom, atTo) <= LENGTH_TOLERANCE_MM) return undefined
    if (atFrom < 0) span.from = Math.max(span.from, atFrom / (atFrom - atTo))
    if (atTo < 0) span.to = Math.min(span.to, atFrom / (atFrom - atTo))
  }
  return span.from < span.to ? span : undefined
}

/** Whether the body holds the plan just outside the fascia, to the right of it, at the span's middle. */
function holdsOutside(body: HidingBody, fascia: RoofFascia, span: Span): boolean {
  const fraction = (span.from + span.to) / 2
  const middle = {
    x: fascia.from.x + (fascia.to.x - fascia.from.x) * fraction,
    y: fascia.from.y + (fascia.to.y - fascia.from.y) * fraction,
  }
  const outside = shift(middle, leftNormal(fascia.from, fascia.to), -ROOF_LINE_SAMPLE_MM)
  return body.regions.some((region) => pointInPolygon(outside, region))
}

/**
 * The spans of the fascia that the body hides: those inside its regions, and those on a side of
 * a region where the body holds the plan outside the fascia or, with a lower order, keeps the
 * eave line the two bodies share, as it keeps the shared soffit.
 */
function spansHiddenBy(fascia: RoofFascia, body: HidingBody, order: number): Span[] {
  return body.regions
    .flatMap((region) => spanInside(fascia.from, fascia.to, region) ?? [])
    .filter((span) => !span.onSide || body.order < order || holdsOutside(body, fascia, span))
}

/**
 * The spans of the segment outside the hidden spans. A span within the tolerance, measured on the
 * derived grid the cut ends snap to, is ignored: a corner that grazes the line does not cut it.
 */
function spansOutside(from: Point, to: Point, hiddenSpans: readonly Span[]): Span[] {
  const length = distance(from, to)
  const longerThanTolerance = (span: Span): boolean =>
    snapToDerivedGrid((span.to - span.from) * length) > LENGTH_TOLERANCE_MM
  const hidden = hiddenSpans
    .filter(longerThanTolerance)
    .sort((first, second) => first.from - second.from)
  const spans: Span[] = []
  let start = 0
  for (const span of hidden) {
    spans.push({ from: start, to: span.from })
    start = Math.max(start, span.to)
  }
  spans.push({ from: start, to: 1 })
  return spans.filter(longerThanTolerance)
}

function pointAt(from: Point, to: Point, fraction: number): Point {
  if (fraction === 0) return from
  if (fraction === 1) return to
  return {
    x: snapToDerivedGrid(from.x + (to.x - from.x) * fraction),
    y: snapToDerivedGrid(from.y + (to.y - from.y) * fraction),
  }
}

/** The parts of the fascia that no other body hides, cut on the level line at its top. */
function cutFascia(fascia: RoofFascia, bodies: readonly HidingBody[], order: number): RoofFascia[] {
  const hidden = bodies.flatMap((body) => spansHiddenBy(fascia, body, order))
  return spansOutside(fascia.from, fascia.to, hidden).map((span) => ({
    ...fascia,
    from: pointAt(fascia.from, fascia.to, span.from),
    to: pointAt(fascia.from, fascia.to, span.to),
  }))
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
  const bodiesByHeight = new Map<number, HidingBody[]>()
  const bodiesAt = (height: number): HidingBody[] => {
    const known = bodiesByHeight.get(height)
    if (known !== undefined) return known
    const bodies = hidingBodiesAtLevel(placed, others, height)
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
  }
}
