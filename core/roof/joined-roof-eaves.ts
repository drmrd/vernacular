import { subtractConvexPolygons } from '../geometry/convex-subtract'
import { distance, pointBetween } from '../geometry/point'
import { pointInPolygon } from '../geometry/polygon'
import {
  spanInside,
  type ConvexRegionSpan,
  type SegmentSpan,
} from '../geometry/segment-convex-span'
import { LENGTH_TOLERANCE_MM, snapToDerivedGrid, snappedPointBetween } from '../geometry/tolerance'
import { leftNormal, shift } from '../geometry/vector'
import type { Point } from '../model/types'
import { ROOF_LINE_SAMPLE_MM } from './joined-roof-lines'
import type { PlacedRoofBody } from './placed-roof-bodies'
import type { RoofEaves, RoofFascia } from './roof-eaves'
import { hiddenRegions, keepsShared } from './roof-hidden-regions'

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

/** Whether the body holds the plan just outside the fascia, to the right of it, at the span's middle. */
function holdsOutside(body: HidingBody, fascia: RoofFascia, span: SegmentSpan): boolean {
  const fraction = (span.from + span.to) / 2
  const middle = pointBetween(fascia.from, fascia.to, fraction)
  const outside = shift(middle, leftNormal(fascia.from, fascia.to), -ROOF_LINE_SAMPLE_MM)
  return body.regions.some((region) => pointInPolygon(outside, region))
}

/**
 * The spans of the fascia that the body hides: those inside its regions, and those on a side of
 * a region where the body holds the plan outside the fascia or, with a lower order, keeps the
 * eave line the two bodies share, as it keeps the shared soffit.
 */
function spansHiddenBy(fascia: RoofFascia, body: HidingBody, ownOrder: number): SegmentSpan[] {
  const hidesSpan = (span: ConvexRegionSpan): boolean =>
    !span.onSide || keepsShared(body.order, ownOrder) || holdsOutside(body, fascia, span)
  return body.regions
    .flatMap((region) => spanInside(fascia.from, fascia.to, region) ?? [])
    .filter(hidesSpan)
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
