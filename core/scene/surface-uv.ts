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

function tiledUv(a: number, b: number, tiling: SurfaceTiling): Uv {
  const angle = tiling.rotationDeg * DEGREES_TO_RADIANS
  const rotatedA = a * Math.cos(angle) + b * Math.sin(angle)
  const rotatedB = -a * Math.sin(angle) + b * Math.cos(angle)
  return { u: rotatedA / tiling.tileSize.width, v: -rotatedB / tiling.tileSize.height }
}

export function wallFaceUv(point: WallFacePoint, outwardNormal: Point, tiling: SurfaceTiling): Uv {
  const alongFace = point.plan.x * -outwardNormal.y + point.plan.y * outwardNormal.x
  return tiledUv(alongFace, point.height, tiling)
}

export function planSurfaceUv(plan: Point, facing: 'up' | 'down', tiling: SurfaceTiling): Uv {
  const firstAxis = facing === 'up' ? plan.x : -plan.x
  return tiledUv(firstAxis, -plan.y, tiling)
}
