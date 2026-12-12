import { tiledUv } from './surface-uv'
import type { SurfaceTiling, Uv } from './surface-uv'

/** A point in a floor's space: plan x and y in mm, and the height above the floor in mm. */
export interface SurfacePoint {
  x: number
  y: number
  height: number
}

/**
 * `uAxis` and `vAxis` are unit directions, in the same x, y, and height components as a point.
 * For a viewer facing the textured side, `uAxis` points right and `vAxis` points up the surface.
 * The texture coordinate v DECREASES along `vAxis` (up the surface is -v, the rule of `tiledUv`),
 * so do not flip `vAxis` to make v grow.
 */
export interface SurfaceFrame {
  origin: SurfacePoint
  uAxis: SurfacePoint
  vAxis: SurfacePoint
}

function projectOffset(point: SurfacePoint, origin: SurfacePoint, axis: SurfacePoint): number {
  return (
    (point.x - origin.x) * axis.x +
    (point.y - origin.y) * axis.y +
    (point.height - origin.height) * axis.height
  )
}

/** The tiled texture coordinate of a point on a surface; see `SurfaceFrame` for the axis contract. */
export function frameSurfaceUv(
  point: SurfacePoint,
  frame: SurfaceFrame,
  tiling: SurfaceTiling,
): Uv {
  return tiledUv(
    projectOffset(point, frame.origin, frame.uAxis),
    projectOffset(point, frame.origin, frame.vAxis),
    tiling,
  )
}
