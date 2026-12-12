import { dot, leftPerp } from '../geometry/vector'
import type { Point } from '../model/types'

export interface SurfaceTiling {
  tileSize: { width: number; height: number }
  rotationDeg: number
}

export interface Uv {
  u: number
  v: number
}

export interface WallFacePoint {
  plan: Point
  /** Height above the world datum: the floor elevation plus the height on the wall. */
  height: number
}

const HALF_TURN_DEGREES = 180
const DEGREES_TO_RADIANS = Math.PI / HALF_TURN_DEGREES

/** `rightward` and `upward` are surface millimeters, from a viewer facing the surface. */
export function tiledUv(rightward: number, upward: number, tiling: SurfaceTiling): Uv {
  const angle = tiling.rotationDeg * DEGREES_TO_RADIANS
  const rotatedRightward = rightward * Math.cos(angle) + upward * Math.sin(angle)
  const rotatedUpward = -rightward * Math.sin(angle) + upward * Math.cos(angle)
  // Decoded textures have flipY false, so v grows down the image: up the surface is -v.
  return {
    u: rotatedRightward / tiling.tileSize.width,
    v: -rotatedUpward / tiling.tileSize.height,
  }
}

/** `outwardNormal` must be unit length; a longer one stretches the image along the face. */
export function wallFaceUv(point: WallFacePoint, outwardNormal: Point, tiling: SurfaceTiling): Uv {
  const rightOfViewer = leftPerp(outwardNormal)
  return tiledUv(dot(point.plan, rightOfViewer), point.height, tiling)
}

export function planSurfaceUv(plan: Point, facing: 'up' | 'down', tiling: SurfaceTiling): Uv {
  const firstAxis = facing === 'up' ? plan.x : -plan.x
  return tiledUv(firstAxis, -plan.y, tiling)
}
