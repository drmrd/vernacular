import {
  LENGTH_TOLERANCE_MM,
  ANGLE_TOLERANCE_RAD,
  JOIN_DISTANCE_MM,
  areParallel,
} from '../geometry/tolerance'
import { distance } from '../geometry/point'
import { distanceToSegment, nearestPointOnSegment } from '../geometry/segment'
import { directionAngle, dot, leftNormal, shift, subtract, unit } from '../geometry/vector'
import { DEFAULT_CHIMNEY_DEPTH_MM, DEFAULT_CHIMNEY_WIDTH_MM } from '../model/factories'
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
  /** How far `raw` lies out from the face on its open side; negative behind the face. */
  readonly openSideOffsetMm: number
  /** The point on the face nearest `raw`. */
  readonly foot: Point
}

/** `first - second`, or zero when the two lie within `tolerance` of each other. */
function differenceBeyond(first: number, second: number, tolerance: number): number {
  const gap = first - second
  return Math.abs(gap) < tolerance ? 0 : gap
}

/** Negative when the foot of `candidate` lies farther north, then farther west, than `best`'s. */
function footOrder(candidate: FaceDistance, best: FaceDistance): number {
  return (
    differenceBeyond(best.foot.y, candidate.foot.y, LENGTH_TOLERANCE_MM) ||
    differenceBeyond(candidate.foot.x, best.foot.x, LENGTH_TOLERANCE_MM)
  )
}

/**
 * Negative when `candidate` should win over `best`: the nearer face, then the face `raw` lies
 * farther out from, then the positive side, then the smaller rotation, then the face whose nearest
 * point lies farther north and then farther west, so the face order matters only for faces that
 * share their nearest point, side and direction.
 */
function preference(candidate: FaceDistance, best: FaceDistance): number {
  return (
    differenceBeyond(candidate.distanceMm, best.distanceMm, LENGTH_TOLERANCE_MM) ||
    differenceBeyond(best.openSideOffsetMm, candidate.openSideOffsetMm, LENGTH_TOLERANCE_MM) ||
    Number(best.face.positiveSide) - Number(candidate.face.positiveSide) ||
    differenceBeyond(
      halfTurnRotation(candidate.face),
      halfTurnRotation(best.face),
      ANGLE_TOLERANCE_RAD,
    ) ||
    footOrder(candidate, best)
  )
}

function nearerFace(best: FaceDistance | undefined, candidate: FaceDistance): FaceDistance {
  return best === undefined || preference(candidate, best) < 0 ? candidate : best
}

function facesWithinTolerance(raw: Point, query: ChimneyWallSnapQuery): readonly FaceDistance[] {
  return query.faces
    .map((face) => ({
      face,
      distanceMm: distanceToSegment(raw, face.start, face.end),
      openSideOffsetMm: dot(subtract(raw, face.start), leftNormal(face.start, face.end)),
      foot: nearestPointOnSegment(raw, face.start, face.end),
    }))
    .filter((entry) => entry.distanceMm <= query.toleranceMm)
}

/** True when `other` meets `face` at an angle, with one of its ends at `end`. */
function meetsAtAngle(end: Point, face: WallFaceLine, other: WallFaceLine): boolean {
  if (areParallel(face.start, face.end, other.start, other.end)) return false
  return [other.start, other.end].some((otherEnd) => distance(end, otherEnd) <= JOIN_DISTANCE_MM)
}

/** The end of `face` nearest `raw` within the tolerance where another nearby face turns a corner. */
function cornerEnd(
  raw: Point,
  face: WallFaceLine,
  nearby: ChimneyWallSnapQuery,
): Point | undefined {
  return [face.start, face.end]
    .filter((end) => distance(raw, end) <= nearby.toleranceMm)
    .filter((end) => nearby.faces.some((other) => meetsAtAngle(end, face, other)))
    .reduce<Point | undefined>(
      (best, end) => (best === undefined || distance(raw, end) < distance(raw, best) ? end : best),
      undefined,
    )
}

/** The stack flush against `face`, with one end at the corner end of that face. */
function poseInCorner(face: WallFaceLine, corner: Point): ChimneyPose {
  const farEnd = corner === face.start ? face.end : face.start
  const endAtCorner = shift(corner, unit(subtract(farEnd, corner)), DEFAULT_CHIMNEY_WIDTH_MM / 2)
  return {
    position: shift(endAtCorner, leftNormal(face.start, face.end), DEFAULT_CHIMNEY_DEPTH_MM / 2),
    rotation: halfTurnRotation(face),
  }
}

/** The face direction as a turn of at least zero and less than a half turn. */
function halfTurnRotation(face: WallFaceLine): number {
  const wrapped = directionAngle(subtract(face.end, face.start)) % Math.PI
  const nonNegative = Math.abs(wrapped < 0 ? wrapped + Math.PI : wrapped)
  return Math.PI - nonNegative < ANGLE_TOLERANCE_RAD ? 0 : nonNegative
}

/**
 * The pose of a stack flush against the wall face nearest `raw`, on that face's open side, set into
 * a corner at an end of that face when the corner lies within the tolerance; undefined when no
 * face lies within the tolerance. The rotation is the face direction folded into at least zero and less than a half turn.
 */
export function chimneyPoseAgainstWall(
  raw: Point,
  query: ChimneyWallSnapQuery,
): ChimneyPose | undefined {
  const nearby = facesWithinTolerance(raw, query)
  const nearest = nearby.reduce<FaceDistance | undefined>(nearerFace, undefined)
  if (nearest === undefined) return undefined
  const { face } = nearest
  const corner = cornerEnd(raw, face, {
    faces: nearby.map((entry) => entry.face),
    toleranceMm: query.toleranceMm,
  })
  if (corner !== undefined) return poseInCorner(face, corner)
  const foot = nearestPointOnSegment(raw, face.start, face.end)
  return {
    position: shift(foot, leftNormal(face.start, face.end), DEFAULT_CHIMNEY_DEPTH_MM / 2),
    rotation: halfTurnRotation(face),
  }
}
