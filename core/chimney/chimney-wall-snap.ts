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

/** True when `other` meets `face` at an angle, with one of its ends at `end`. */
function meetsAtAngle(end: Point, face: WallFaceLine, other: WallFaceLine): boolean {
  if (areParallel(face.start, face.end, other.start, other.end)) return false
  return [other.start, other.end].some((otherEnd) => distance(end, otherEnd) <= JOIN_DISTANCE_MM)
}

/** One end of a face, with the end at the other side of the face. */
interface FaceEnd {
  readonly near: Point
  readonly far: Point
}

/** The faces around the pointer, and how near an end of one must lie to count as its corner. */
interface CornerSearch {
  readonly nearbyFaces: readonly WallFaceLine[]
  readonly radiusMm: number
}

/** The end of `face` nearest `raw` within the radius where another nearby face turns a corner. */
function cornerEnd(raw: Point, face: WallFaceLine, search: CornerSearch): FaceEnd | undefined {
  const ends: readonly FaceEnd[] = [
    { near: face.start, far: face.end },
    { near: face.end, far: face.start },
  ]
  return ends
    .map((end) => ({ end, reachMm: distance(raw, end.near) }))
    .filter(
      ({ end, reachMm }) =>
        reachMm <= search.radiusMm &&
        search.nearbyFaces.some((other) => meetsAtAngle(end.near, face, other)),
    )
    .reduce<{ end: FaceEnd; reachMm: number } | undefined>(
      (best, end) => (best === undefined || end.reachMm < best.reachMm ? end : best),
      undefined,
    )?.end
}

/** The stack flush against `face` on its open side, centered on `pointOnFace`. */
function poseFlushOn(face: WallFaceLine, pointOnFace: Point): ChimneyPose {
  return {
    position: shift(pointOnFace, leftNormal(face.start, face.end), DEFAULT_CHIMNEY_DEPTH_MM / 2),
    rotation: halfTurnRotation(face),
  }
}

/** The stack flush against `face`, with one end at the corner end of that face. */
function poseInCorner(face: WallFaceLine, corner: FaceEnd): ChimneyPose {
  const towardFarEnd = unit(subtract(corner.far, corner.near))
  return poseFlushOn(face, shift(corner.near, towardFarEnd, DEFAULT_CHIMNEY_WIDTH_MM / 2))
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

/** The face direction as a turn of at least zero and less than a half turn. */
function halfTurnRotation(face: WallFaceLine): number {
  const wrapped = directionAngle(subtract(face.end, face.start)) % Math.PI
  const nonNegative = Math.abs(wrapped < 0 ? wrapped + Math.PI : wrapped)
  return Math.PI - nonNegative < ANGLE_TOLERANCE_RAD ? 0 : nonNegative
}

/**
 * The pose of a stack flush against the wall face nearest `raw`, on that face's open side, set into
 * a corner at an end of that face when the corner lies within the tolerance; undefined when no
 * face lies within the tolerance. The rotation is the face direction folded into at least zero and
 * less than a half turn.
 */
export function chimneyPoseAgainstWall(
  raw: Point,
  query: ChimneyWallSnapQuery,
): ChimneyPose | undefined {
  const nearby = facesWithinTolerance(raw, query)
  const preferred = preferredCandidate(nearby)
  if (preferred === undefined) return undefined
  const { face, foot } = preferred
  const corner = cornerEnd(raw, face, {
    nearbyFaces: nearby.map((entry) => entry.face),
    radiusMm: query.toleranceMm,
  })
  return corner === undefined ? poseFlushOn(face, foot) : poseInCorner(face, corner)
}
