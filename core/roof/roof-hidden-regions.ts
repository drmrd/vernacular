import { clipConvexPolygon, type HalfPlane } from '../geometry/convex-clip'
import { cornersOf } from '../geometry/convex-loop-rules'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { dot, negate, subtract } from '../geometry/vector'
import type { Point } from '../model/types'
import type { PlacedRoofBody } from './placed-roof-bodies'
import { eavePlanes, roofFootprint, type EavePlane } from './roof-body'
import { soffitHeight } from './soffit-height'

/** A world height over the plan: base + dot(point, gradient). A level surface has a zero gradient. */
export interface HeightPlane {
  base: number
  gradient: Point
}

/** A surface of one body: its plane over the whole plan, and the body's place in the pass. */
export interface OwnedSurface {
  plane: HeightPlane
  order: number
}

/** The world plane over one eave edge of a placed body. */
export function eaveHeightPlane(placed: PlacedRoofBody, plane: EavePlane): HeightPlane {
  const { plateHeight, roof } = placed.body
  return {
    base: placed.elevation + plateHeight - roof.pitch * dot(plane.origin, plane.inward),
    gradient: { x: roof.pitch * plane.inward.x, y: roof.pitch * plane.inward.y },
  }
}

/** Two planes to compare, and whether a surface they share counts as below (section 6.2). */
interface HeightComparison {
  surface: HeightPlane
  ceiling: HeightPlane
  sharedIsBelow: boolean
}

/** The plan points where the gap `surface - ceiling` is at most `limit`. */
function gapAtMost(comparison: HeightComparison, limit: number): HalfPlane {
  const { surface, ceiling } = comparison
  const normal = subtract(ceiling.gradient, surface.gradient)
  return { normal, offset: surface.base - ceiling.base - limit }
}

/**
 * Two planes whose gradients differ by less than this (rise per run) count as one surface. A
 * 1/4-in-12 roof against a level soffit (about 0.021) stays above it.
 */
const SHARED_SURFACE_SLOPE_TOLERANCE = 0.01

/** Whether two planes count as one surface: their gradients differ by less than the tolerance. */
export function sharesSurface(first: HeightPlane, second: HeightPlane): boolean {
  const difference = subtract(first.gradient, second.gradient)
  return Math.hypot(difference.x, difference.y) < SHARED_SURFACE_SLOPE_TOLERANCE
}

/**
 * The part of `polygon` where `surface` is at or below `ceiling`. When the two gradients differ by
 * less than `SHARED_SURFACE_SLOPE_TOLERANCE`, the planes are one shared surface where their gap is
 * within the length tolerance, and `sharedIsBelow` gives that band to the hidden or the visible
 * side. Planes that cross at a clear angle are cut at the crossing line.
 */
function clipBelow(polygon: Point[], comparison: HeightComparison): Point[] {
  const tieLimit = comparison.sharedIsBelow ? LENGTH_TOLERANCE_MM : -LENGTH_TOLERANCE_MM
  const crossingLine = gapAtMost(comparison, 0)
  // Equal gradients: the gap is the same everywhere, and the clip cannot divide by a zero normal.
  if (crossingLine.normal.x === 0 && crossingLine.normal.y === 0) {
    return crossingLine.offset <= tieLimit ? polygon : []
  }
  const limit = sharesSurface(comparison.surface, comparison.ceiling) ? tieLimit : 0
  return clipConvexPolygon(polygon, gapAtMost(comparison, limit))
}

/** Whether a body keeps the surface it shares with another: the body with the lower order does. */
export function keepsShared(otherOrder: number, ownOrder: number): boolean {
  return otherOrder < ownOrder
}

/** The part of `polygon` where `surface` is at or below every eave plane of `other`. */
function clipBelowBody(polygon: Point[], surface: OwnedSurface, other: PlacedRoofBody): Point[] {
  const sharedIsBelow = keepsShared(other.order, surface.order)
  return eavePlanes(other.body.roof).reduce(
    (remaining, plane) =>
      clipBelow(remaining, {
        surface: surface.plane,
        ceiling: eaveHeightPlane(other, plane),
        sharedIsBelow,
      }),
    polygon,
  )
}

/** The level world plane of the soffits of `other`, the roof thickness below its eave line. */
function soffitHeightPlane(other: PlacedRoofBody): HeightPlane {
  return { base: other.elevation + soffitHeight(other.body), gradient: { x: 0, y: 0 } }
}

/**
 * The part of the boxed eave of `other` over one eave edge where the surface lies: outside the
 * edge's plate line, below every eave plane, and at or above the soffit.
 */
function eaveBandRegion(surface: OwnedSurface, other: PlacedRoofBody, plane: EavePlane): Point[] {
  const beyondPlate = { normal: negate(plane.inward), offset: -dot(plane.origin, plane.inward) }
  const band = clipConvexPolygon(roofFootprint(other.body.roof), beyondPlate)
  return clipBelow(clipBelowBody(band, surface, other), {
    surface: soffitHeightPlane(other),
    ceiling: surface.plane,
    sharedIsBelow: keepsShared(other.order, surface.order),
  })
}

/**
 * The convex plan regions where the surface lies inside the solid of `other` (section 6.2). The
 * surface is a whole plane, so the caller cuts the regions to its own face, soffit, or line.
 * Two eave bands that meet at a corner both hold the corner square, so regions can overlap:
 * subtract them, do not sum their areas.
 */
export function hiddenRegions(surface: OwnedSurface, other: PlacedRoofBody): Point[][] {
  const plateOutline = cornersOf(other.body.roof.outline)
  const bands = eavePlanes(other.body.roof).map((plane) => eaveBandRegion(surface, other, plane))
  return [clipBelowBody(plateOutline, surface, other), ...bands].filter(
    (region) => region.length > 0,
  )
}
