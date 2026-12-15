import { halfPlaneLeftOf } from '../geometry/convex-clip'
import { convexHull } from '../geometry/convex-hull'
import { nextOf } from '../geometry/convex-loop-rules'
import { distance } from '../geometry/point'
import { subtractConvexPolygons } from '../geometry/convex-subtract'
import { LENGTH_TOLERANCE_MM, snapToDerivedGrid } from '../geometry/tolerance'
import { dot } from '../geometry/vector'
import type { Point } from '../model/types'
import type { PlacedRoofBody } from './placed-roof-bodies'
import type { RoofEaves, RoofFascia } from './roof-eaves'
import { hiddenRegions } from './roof-hidden-regions'

/** The parts of the level surface at `height` above the body's elevation that lie inside any other body. */
export function hiddenRegionsAtLevel(
  placed: PlacedRoofBody,
  others: readonly PlacedRoofBody[],
  height: number,
): Point[][] {
  const surface = {
    plane: { base: placed.elevation + height, gradient: { x: 0, y: 0 } },
    order: placed.order,
  }
  return others.flatMap((other) => hiddenRegions(surface, other))
}

/** A part of a segment, as fractions of its length from its start. */
interface Span {
  from: number
  to: number
}

/** The span of the segment that lies inside the convex region by more than the length tolerance. */
function spanInside(from: Point, to: Point, region: readonly Point[]): Span | undefined {
  const hull = convexHull(region)
  const span = { from: 0, to: 1 }
  for (const [index, corner] of hull.entries()) {
    const side = halfPlaneLeftOf(corner, nextOf(hull, index, corner))
    const normalLength = Math.hypot(side.normal.x, side.normal.y)
    const atFrom = (dot(from, side.normal) - side.offset) / normalLength
    const atTo = (dot(to, side.normal) - side.offset) / normalLength
    if (Math.max(atFrom, atTo) <= LENGTH_TOLERANCE_MM) return undefined
    if (atFrom < 0) span.from = Math.max(span.from, atFrom / (atFrom - atTo))
    if (atTo < 0) span.to = Math.min(span.to, atFrom / (atFrom - atTo))
  }
  return span.from < span.to ? span : undefined
}

/** The spans of the segment outside every region, each longer than the length tolerance. */
function spansOutside(from: Point, to: Point, regions: readonly Point[][]): Span[] {
  const hidden = regions
    .flatMap((region) => spanInside(from, to, region) ?? [])
    .sort((first, second) => first.from - second.from)
  const spans: Span[] = []
  let start = 0
  for (const span of hidden) {
    spans.push({ from: start, to: span.from })
    start = Math.max(start, span.to)
  }
  spans.push({ from: start, to: 1 })
  const length = distance(from, to)
  return spans.filter((span) => (span.to - span.from) * length > LENGTH_TOLERANCE_MM)
}

function pointAt(from: Point, to: Point, fraction: number): Point {
  if (fraction === 0) return from
  if (fraction === 1) return to
  return {
    x: snapToDerivedGrid(from.x + (to.x - from.x) * fraction),
    y: snapToDerivedGrid(from.y + (to.y - from.y) * fraction),
  }
}

/** The parts of the fascia outside the regions, cut on the level line at its top. */
function cutFascia(fascia: RoofFascia, regions: readonly Point[][]): RoofFascia[] {
  return spansOutside(fascia.from, fascia.to, regions).map((span) => ({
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
  const soffitRegions = new Map<number, Point[][]>()
  const regionsAt = (height: number): Point[][] => {
    const known = soffitRegions.get(height)
    if (known !== undefined) return known
    const regions = hiddenRegionsAtLevel(placed, others, height)
    soffitRegions.set(height, regions)
    return regions
  }
  return {
    ...eaves,
    soffits: eaves.soffits.flatMap((soffit) =>
      subtractConvexPolygons(soffit.corners, regionsAt(soffit.height)).map((corners) => ({
        ...soffit,
        corners,
      })),
    ),
    fascias: eaves.fascias.flatMap((fascia) => cutFascia(fascia, regionsAt(fascia.top))),
  }
}
