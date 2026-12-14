import { clipConvexPolygon } from '../geometry/convex-clip'
import { cornersOf } from '../geometry/convex-loop-rules'
import { LENGTH_TOLERANCE_MM, SUPPORTED_EXTENT_MM } from '../geometry/tolerance'
import { dot, subtract } from '../geometry/vector'
import type { Point } from '../model/types'
import type { PlacedRoofBody } from './placed-roof-bodies'
import { eavePlanes, type EavePlane } from './roof-body'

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

/**
 * The convex plan regions where the surface lies inside the solid of `other` (section 6.2). The
 * surface is a whole plane, so the caller cuts the regions to its own face, soffit, or line.
 */
export function hiddenRegions(surface: OwnedSurface, other: PlacedRoofBody): Point[][] {
  const plateOutline = cornersOf(other.body.roof.outline)
  const region = eavePlanes(other.body.roof).reduce(
    (remaining, plane) => clipBelow(remaining, surface.plane, eaveHeightPlane(other, plane)),
    plateOutline,
  )
  return region.length === 0 ? [] : [region]
}
