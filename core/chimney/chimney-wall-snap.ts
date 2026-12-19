import {
  LENGTH_TOLERANCE_MM,
  ANGLE_TOLERANCE_RAD,
  JOIN_DISTANCE_MM,
  areParallel,
} from '../geometry/tolerance'
import { distance } from '../geometry/point'
import { distanceToSegment, nearestPointOnSegment } from '../geometry/segment'
import { directionAngle, leftNormal, shift, subtract, unit } from '../geometry/vector'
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
}

function nearerFace(best: FaceDistance | undefined, candidate: FaceDistance): FaceDistance {
  if (best === undefined) return candidate
  const gap = candidate.distanceMm - best.distanceMm
  if (Math.abs(gap) < LENGTH_TOLERANCE_MM) return candidate.face.positiveSide ? candidate : best
  return gap < 0 ? candidate : best
}

/** A point where the ends of two faces that are not parallel meet. */
interface WallCorner {
  readonly point: Point
  readonly faces: readonly [WallFaceLine, WallFaceLine]
}

interface CornerDistance {
  readonly corner: WallCorner
  readonly distanceMm: number
}

function sharedEnd(first: WallFaceLine, second: WallFaceLine): Point | undefined {
  return [first.start, first.end].find((end) =>
    [second.start, second.end].some((other) => distance(end, other) <= JOIN_DISTANCE_MM),
  )
}

/** Every corner of the faces; collinear faces that meet end to end make no corner. */
function wallCorners(faces: readonly WallFaceLine[]): readonly WallCorner[] {
  return faces.flatMap((first, index) =>
    faces.slice(index + 1).flatMap((second): WallCorner[] => {
      if (areParallel(first.start, first.end, second.start, second.end)) return []
      const point = sharedEnd(first, second)
      return point === undefined ? [] : [{ point, faces: [first, second] }]
    }),
  )
}

function nearestCorner(raw: Point, query: ChimneyWallSnapQuery): WallCorner | undefined {
  return wallCorners(query.faces)
    .map((corner) => ({ corner, distanceMm: distance(raw, corner.point) }))
    .filter((entry) => entry.distanceMm <= query.toleranceMm)
    .reduce<CornerDistance | undefined>(
      (best, candidate) =>
        best === undefined || candidate.distanceMm < best.distanceMm ? candidate : best,
      undefined,
    )?.corner
}

/** The stack flush against the corner face nearer `raw`, with one end at the corner. */
function poseInCorner(raw: Point, corner: WallCorner): ChimneyPose {
  const { face } = corner.faces
    .map((candidate) => ({
      face: candidate,
      distanceMm: distanceToSegment(raw, candidate.start, candidate.end),
    }))
    .reduce(nearerFace)
  const farEnd =
    distance(face.start, corner.point) < distance(face.end, corner.point) ? face.end : face.start
  const endAtCorner = shift(
    corner.point,
    unit(subtract(farEnd, corner.point)),
    DEFAULT_CHIMNEY_WIDTH_MM / 2,
  )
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
 * The pose of a stack set into the wall corner nearest `raw`, or else standing flush against the
 * wall face nearest `raw`, on that face's open side; undefined when no face lies within the
 * tolerance. The rotation is the face direction folded into at least zero and less than a half turn.
 */
export function chimneyPoseAgainstWall(
  raw: Point,
  query: ChimneyWallSnapQuery,
): ChimneyPose | undefined {
  const corner = nearestCorner(raw, query)
  if (corner !== undefined) return poseInCorner(raw, corner)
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
