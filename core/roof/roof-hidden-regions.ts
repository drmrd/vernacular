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

/** The plan points where the gap `surface - ceiling` is at least `limit`. */
function gapAtLeast(comparison: HeightComparison, limit: number): HalfPlane {
  const { normal, offset } = gapAtMost(comparison, limit)
  return { normal: negate(normal), offset: -offset }
}

/**
 * The part of `polygon` where `surface` is at or below `ceiling`. Where the gap between the two is
 * within the length tolerance, they are one shared surface, and `sharedIsBelow` gives that band to
 * the hidden side or the visible side. Where the planes cross at a clear angle, the band beside the
 * crossing line is a sliver the clip drops, so the line stays where the gap is zero.
 */
function clipBelow(polygon: Point[], comparison: HeightComparison): Point[] {
  const tieLimit = comparison.sharedIsBelow ? LENGTH_TOLERANCE_MM : -LENGTH_TOLERANCE_MM
  const crossingLine = gapAtMost(comparison, 0)
  if (crossingLine.normal.x === 0 && crossingLine.normal.y === 0) {
    return crossingLine.offset <= tieLimit ? polygon : []
  }
  const [low, high] = [Math.min(0, tieLimit), Math.max(0, tieLimit)]
  const tieBand = [gapAtLeast(comparison, low), gapAtMost(comparison, high)].reduce(
    clipConvexPolygon,
    polygon,
  )
  const limit = tieBand.length > 0 ? tieLimit : 0
  return clipConvexPolygon(polygon, gapAtMost(comparison, limit))
}

/** Whether `other` keeps a surface it shares with `surface`: the body with the lower order does. */
function otherKeepsShared(surface: OwnedSurface, other: PlacedRoofBody): boolean {
  return other.order < surface.order
}

/** The part of `polygon` where `surface` is at or below every eave plane of `other`. */
function clipBelowBody(polygon: Point[], surface: OwnedSurface, other: PlacedRoofBody): Point[] {
  const sharedIsBelow = otherKeepsShared(surface, other)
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
    sharedIsBelow: otherKeepsShared(surface, other),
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
