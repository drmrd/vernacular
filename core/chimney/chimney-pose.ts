import { ANGLE_TOLERANCE_RAD } from '../geometry/tolerance'
import { directionAngle, leftNormal, shift, subtract } from '../geometry/vector'
import { DEFAULT_CHIMNEY_DEPTH_MM } from '../model/factories'
import type { Point } from '../model/types'
import type { WallFaceLine } from './wall-face-lines'

/** Where a chimney stack stands and how far it is turned, in millimeters and radians. */
export interface ChimneyPose {
  readonly position: Point
  /** Counter-clockwise turn in radians. */
  readonly rotation: number
}

/** The wall faces a stack may sit against, and how near the pointer must come to one. */
export interface ChimneyWallSnapQuery {
  readonly faces: readonly WallFaceLine[]
  readonly toleranceMm: number
}

/** The face direction as a turn of at least zero and less than a half turn. */
export function halfTurnRotation(face: WallFaceLine): number {
  const wrapped = directionAngle(subtract(face.end, face.start)) % Math.PI
  const nonNegative = Math.abs(wrapped < 0 ? wrapped + Math.PI : wrapped)
  return Math.PI - nonNegative < ANGLE_TOLERANCE_RAD ? 0 : nonNegative
}

/** The stack flush against `face` on its open side, centered on `pointOnFace`. */
export function poseFlushOn(face: WallFaceLine, pointOnFace: Point): ChimneyPose {
  return {
    position: shift(pointOnFace, leftNormal(face.start, face.end), DEFAULT_CHIMNEY_DEPTH_MM / 2),
    rotation: halfTurnRotation(face),
  }
}
