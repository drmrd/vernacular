import { LENGTH_TOLERANCE_MM, ANGLE_TOLERANCE_RAD } from '../geometry/tolerance'
import { distanceToSegment, nearestPointOnSegment } from '../geometry/segment'
import { dot, leftNormal, subtract } from '../geometry/vector'
import type { Point } from '../model/types'
import { chimneyPoseInCorner } from './chimney-corner-pose'
import {
  halfTurnRotation,
  poseFlushOn,
  type ChimneyPose,
  type ChimneyWallSnapQuery,
} from './chimney-pose'
import type { WallFaceLine } from './wall-face-lines'

export type { ChimneyWallSnapQuery }

interface FaceCandidate {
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
function footOrder(candidate: FaceCandidate, best: FaceCandidate): number {
  return (
    differenceBeyond(best.foot.y, candidate.foot.y, LENGTH_TOLERANCE_MM) ||
    differenceBeyond(candidate.foot.x, best.foot.x, LENGTH_TOLERANCE_MM)
  )
}

/**
 * Negative when `candidate` should win over `best`: the nearer face, then the face `raw` lies
 * farther out from, then the positive side, then the smaller rotation, then the face whose nearest
 * point lies farther north, then farther west. Each key compares within its tolerance, so the face
 * order does not change the result unless the keys of three or more faces chain within that
 * tolerance.
 */
function comparePreference(candidate: FaceCandidate, best: FaceCandidate): number {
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

function preferredFace(best: FaceCandidate | undefined, candidate: FaceCandidate): FaceCandidate {
  return best === undefined || comparePreference(candidate, best) < 0 ? candidate : best
}

function preferredCandidate(nearby: readonly FaceCandidate[]): FaceCandidate | undefined {
  return nearby.reduce<FaceCandidate | undefined>(preferredFace, undefined)
}

function facesWithinTolerance(raw: Point, query: ChimneyWallSnapQuery): readonly FaceCandidate[] {
  return query.faces
    .map((face) => ({
      face,
      distanceMm: distanceToSegment(raw, face.start, face.end),
      openSideOffsetMm: dot(subtract(raw, face.start), leftNormal(face.start, face.end)),
      foot: nearestPointOnSegment(raw, face.start, face.end),
    }))
    .filter((entry) => entry.distanceMm <= query.toleranceMm)
}

/**
 * The face the snap prefers for `raw` among the faces within `toleranceMm`, by the preference
 * order of the snap itself; undefined when none lies that near.
 */
export function preferredWallFace(
  raw: Point,
  query: ChimneyWallSnapQuery,
): WallFaceLine | undefined {
  return preferredCandidate(facesWithinTolerance(raw, query))?.face
}

/**
 * The pose of a stack flush against the wall face nearest `raw`, on that face's open side, set into
 * a corner at an end of that straight wall when the corner lies within the tolerance, and clear of
 * the other wall where that corner is sharp, however far `raw` lies from it; undefined when no face
 * lies within the tolerance. A sharp corner is left out when the straight wall is too short to hold
 * the center of the moved stack; the stack then stays opposite `raw`. The rotation is the face
 * direction folded into at least zero and less than a half turn.
 */
export function chimneyPoseAgainstWall(
  raw: Point,
  query: ChimneyWallSnapQuery,
): ChimneyPose | undefined {
  const preferred = preferredCandidate(facesWithinTolerance(raw, query))
  if (preferred === undefined) return undefined
  const { face, foot } = preferred
  return chimneyPoseInCorner(raw, face, query) ?? poseFlushOn(face, foot)
}
