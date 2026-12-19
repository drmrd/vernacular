import { LENGTH_TOLERANCE_MM, ANGLE_TOLERANCE_RAD } from '../geometry/tolerance'
import { distanceToSegment, nearestPointOnSegment } from '../geometry/segment'
import { directionAngle, leftNormal, shift, subtract } from '../geometry/vector'
import { DEFAULT_CHIMNEY_DEPTH_MM } from '../model/factories'
import type { Point } from '../model/types'
import type { ChimneyPose } from './chimney-pose'
import type { WallFaceLine } from './wall-face-lines'

/** The wall faces a stack may sit against, and how near the pointer must come to one. */
export interface ChimneyWallSnapQuery {
  readonly faces: readonly WallFaceLine[]
  readonly toleranceMm: number
}

interface FaceDistance {
  readonly face: WallFaceLine
  readonly distanceMm: number
}

function nearerFace(best: FaceDistance | undefined, candidate: FaceDistance): FaceDistance {
  if (best === undefined) return candidate
  const gap = candidate.distanceMm - best.distanceMm
  if (Math.abs(gap) < LENGTH_TOLERANCE_MM) return candidate.face.positiveSide ? candidate : best
  return gap < 0 ? candidate : best
}

/** The face direction as a turn of at least zero and less than a half turn. */
function halfTurnRotation(face: WallFaceLine): number {
  const wrapped = directionAngle(subtract(face.end, face.start)) % Math.PI
  const nonNegative = Math.abs(wrapped < 0 ? wrapped + Math.PI : wrapped)
  return Math.PI - nonNegative < ANGLE_TOLERANCE_RAD ? 0 : nonNegative
}

/**
 * The pose of a stack standing flush against the wall face nearest `raw`, on that face's open side,
 * or undefined when no face lies within the tolerance. The rotation is the face direction folded
 * into at least zero and less than a half turn.
 */
export function chimneyPoseAgainstWall(
  raw: Point,
  query: ChimneyWallSnapQuery,
): ChimneyPose | undefined {
  const nearest = query.faces
    .map((face) => ({ face, distanceMm: distanceToSegment(raw, face.start, face.end) }))
    .filter((entry) => entry.distanceMm <= query.toleranceMm)
    .reduce<FaceDistance | undefined>(nearerFace, undefined)
  if (nearest === undefined) return undefined
  const { face } = nearest
  const foot = nearestPointOnSegment(raw, face.start, face.end)
  return {
    position: shift(foot, leftNormal(face.start, face.end), DEFAULT_CHIMNEY_DEPTH_MM / 2),
    rotation: halfTurnRotation(face),
  }
}
