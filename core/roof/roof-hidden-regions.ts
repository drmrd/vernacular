import { clipConvexPolygon } from '../geometry/convex-clip'
import { cornersOf } from '../geometry/convex-loop-rules'
import { LENGTH_TOLERANCE_MM, SUPPORTED_EXTENT_MM } from '../geometry/tolerance'
import { dot, negate, subtract } from '../geometry/vector'
import type { Point } from '../model/types'
import type { PlacedRoofBody } from './placed-roof-bodies'
import { eavePlanes, roofFootprint, type EavePlane } from './roof-body'
import { soffitHeight } from './soffit-height'

/** Gradients this close move the height less than one length tolerance anywhere in the plan. */
const PARALLEL_GRADIENT_LIMIT = LENGTH_TOLERANCE_MM / SUPPORTED_EXTENT_MM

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

/** The part of `polygon` where `surface` is at or below `ceiling`. */
function clipBelow(polygon: Point[], surface: HeightPlane, ceiling: HeightPlane): Point[] {
  const normal = subtract(ceiling.gradient, surface.gradient)
  const offset = surface.base - ceiling.base
  if (Math.hypot(normal.x, normal.y) < PARALLEL_GRADIENT_LIMIT)
    return offset <= LENGTH_TOLERANCE_MM ? polygon : []
  return clipConvexPolygon(polygon, { normal, offset })
}

/** The part of `polygon` where `surface` is at or below every eave plane of `other`. */
function clipBelowBody(polygon: Point[], surface: HeightPlane, other: PlacedRoofBody): Point[] {
  return eavePlanes(other.body.roof).reduce(
    (remaining, plane) => clipBelow(remaining, surface, eaveHeightPlane(other, plane)),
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
function eaveBandRegion(surface: HeightPlane, other: PlacedRoofBody, plane: EavePlane): Point[] {
  const beyondPlate = { normal: negate(plane.inward), offset: -dot(plane.origin, plane.inward) }
  const band = clipConvexPolygon(roofFootprint(other.body.roof), beyondPlate)
  return clipBelow(clipBelowBody(band, surface, other), soffitHeightPlane(other), surface)
}

/**
 * The convex plan regions where the surface lies inside the solid of `other` (section 6.2). The
 * surface is a whole plane, so the caller cuts the regions to its own face, soffit, or line.
 * Two eave bands that meet at a corner both hold the corner square, so regions can overlap:
 * subtract them, do not sum their areas.
 */
export function hiddenRegions(surface: OwnedSurface, other: PlacedRoofBody): Point[][] {
  const plateOutline = cornersOf(other.body.roof.outline)
  const bands = eavePlanes(other.body.roof).map((plane) =>
    eaveBandRegion(surface.plane, other, plane),
  )
  return [clipBelowBody(plateOutline, surface.plane, other), ...bands].filter(
    (region) => region.length > 0,
  )
}
