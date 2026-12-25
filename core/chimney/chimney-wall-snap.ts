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

/** One end of a face, with the end at the other side of the face. */
interface FaceEnd {
  readonly near: Point
  readonly far: Point
}

function endsOf(face: WallFaceLine): readonly FaceEnd[] {
  return [
    { near: face.start, far: face.end },
    { near: face.end, far: face.start },
  ]
}

/**
 * `end` with its far point moved to where the straight wall ends. A wall has one face per piece, and
 * it is split wherever another wall joins it, even on its far side.
 */
function alongStraightWall(end: FaceEnd, faces: readonly WallFaceLine[]): FaceEnd {
  const direction = subtract(end.far, end.near)
  const next = faces
    .filter((face) => areParallel(end.near, end.far, face.start, face.end))
    .flatMap(endsOf)
    .find(
      ({ near, far }) =>
        distance(end.far, near) <= JOIN_DISTANCE_MM && dot(subtract(far, end.far), direction) > 0,
    )
  return next === undefined ? end : alongStraightWall({ near: end.near, far: next.far }, faces)
}

/** The pieces of one wall face, each one joined to the far end of the piece before it. */
type JoinedPieces = readonly [FaceEnd, ...FaceEnd[]]

/**
 * The cosine of the largest turn, about 53 degrees, at which a face still goes on as the same wall.
 * It lets a bend of 45 degrees through, and it stops well before the square corner of a closet.
 */
const LEAST_ONWARD_COSINE = 0.6

/**
 * `first` with the pieces that go on from its far end. A piece may lie a little off the line of the
 * one before it or bend away from it, but it may not turn a corner away from the direction of
 * `first`.
 */
function joinedPieces(
  first: FaceEnd,
  faces: readonly WallFaceLine[],
  direction = unit(subtract(first.far, first.near)),
): JoinedPieces {
  const next = faces
    .flatMap(endsOf)
    .find(
      ({ near, far }) =>
        distance(first.far, near) <= JOIN_DISTANCE_MM &&
        dot(subtract(far, first.far), direction) > LEAST_ONWARD_COSINE * distance(first.far, far),
    )
  return next === undefined ? [first] : [first, ...joinedPieces(next, faces, direction)]
}

/** The walls of `others` that start at `end` and meet `face` at an angle there. */
function wallsMeetingAt(
  end: Point,
  face: WallFaceLine,
  others: readonly WallFaceLine[],
): readonly JoinedPieces[] {
  return others
    .filter((other) => !areParallel(face.start, face.end, other.start, other.end))
    .flatMap(endsOf)
    .filter((otherEnd) => distance(end, otherEnd.near) <= JOIN_DISTANCE_MM)
    .map((otherEnd) => joinedPieces(otherEnd, others))
}

/** The end of a straight wall face at a corner, with the other walls that meet it there. */
interface FaceCorner {
  readonly end: FaceEnd
  readonly otherWalls: readonly JoinedPieces[]
}

/**
 * The end of the straight wall of `face` nearest `raw` within the tolerance where another face turns
 * a corner.
 */
function faceCorner(
  raw: Point,
  face: WallFaceLine,
  query: ChimneyWallSnapQuery,
): FaceCorner | undefined {
  return endsOf(face)
    .map(({ near, far }) => alongStraightWall({ near: far, far: near }, query.faces))
    .map(({ near, far }) => ({ near: far, far: near }))
    .map((end) => ({
      end,
      otherWalls: wallsMeetingAt(end.near, face, query.faces),
      reachMm: distance(raw, end.near),
    }))
    .filter(({ otherWalls, reachMm }) => reachMm <= query.toleranceMm && otherWalls.length > 0)
    .reduce<(FaceCorner & { reachMm: number }) | undefined>(
      (best, corner) => (best === undefined || corner.reachMm < best.reachMm ? corner : best),
      undefined,
    )
}

/** The stack flush against `face` on its open side, centered on `pointOnFace`. */
function poseFlushOn(face: WallFaceLine, pointOnFace: Point): ChimneyPose {
  return {
    position: shift(pointOnFace, leftNormal(face.start, face.end), DEFAULT_CHIMNEY_DEPTH_MM / 2),
    rotation: halfTurnRotation(face),
  }
}

/** Where a point lies from a corner: along the face of the stack, and out from it. */
interface CornerOffset {
  readonly runMm: number
  readonly riseMm: number
}

/** How far the piece from `near` to `far` runs along the face before it rises past the stack. */
function runBesideStackMm(near: CornerOffset, far: CornerOffset): number {
  if (far.riseMm <= DEFAULT_CHIMNEY_DEPTH_MM) return far.runMm
  const fraction = (DEFAULT_CHIMNEY_DEPTH_MM - near.riseMm) / (far.riseMm - near.riseMm)
  return near.runMm + (far.runMm - near.runMm) * fraction
}

/**
 * How far along `face` the stack moves from the corner to stay clear of the other wall there. It is
 * zero unless that wall leans over the stack on the open side of `face`, and it stops at the far end
 * of a wall too short to reach the far side of the stack.
 */
function clearanceMm(face: WallFaceLine, alongFace: Point, otherWall: JoinedPieces): number {
  const corner = otherWall[0].near
  const outward = leftNormal(face.start, face.end)
  const offsetOf = (point: Point): CornerOffset => ({
    runMm: dot(subtract(point, corner), alongFace),
    riseMm: dot(subtract(point, corner), outward),
  })
  if (offsetOf(otherWall[0].far).riseMm <= 0) return 0
  const runs = otherWall
    .map(({ near, far }) => ({ near: offsetOf(near), far: offsetOf(far) }))
    .filter(({ near }) => near.riseMm < DEFAULT_CHIMNEY_DEPTH_MM)
    .map(({ near, far }) => runBesideStackMm(near, far))
  return Math.max(0, ...runs)
}

/** The stack flush against `face`, as near the corner as the other walls that meet there let it. */
function poseInCorner(face: WallFaceLine, { end, otherWalls }: FaceCorner): ChimneyPose {
  const alongFace = unit(subtract(end.far, end.near))
  const clearances = otherWalls.map((otherWall) => clearanceMm(face, alongFace, otherWall))
  const reachMm = DEFAULT_CHIMNEY_WIDTH_MM / 2 + Math.max(...clearances)
  return poseFlushOn(face, shift(end.near, alongFace, reachMm))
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
 * a corner at an end of that straight wall when the corner lies within the tolerance, and clear of
 * the other wall where that corner is sharp; undefined when no face lies within the tolerance. The
 * rotation is the face direction folded into at least zero and less than a half turn.
 */
export function chimneyPoseAgainstWall(
  raw: Point,
  query: ChimneyWallSnapQuery,
): ChimneyPose | undefined {
  const preferred = preferredCandidate(facesWithinTolerance(raw, query))
  if (preferred === undefined) return undefined
  const { face, foot } = preferred
  const corner = faceCorner(raw, face, query)
  return corner === undefined ? poseFlushOn(face, foot) : poseInCorner(face, corner)
}
