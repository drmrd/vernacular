import { tiledUv } from './surface-uv'
import type { SurfaceTiling, Uv } from './surface-uv'

/** A point in a floor's space: plan x and y in mm, and the height above the floor in mm. */
export interface SurfacePoint {
  x: number
  y: number
  height: number
}

/** `uAxis` and `vAxis` are unit vectors. */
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
