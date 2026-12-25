import { JOIN_DISTANCE_MM, areParallel } from '../geometry/tolerance'
import { distance } from '../geometry/point'
import { dot, leftNormal, shift, subtract, unit } from '../geometry/vector'
import { DEFAULT_CHIMNEY_DEPTH_MM, DEFAULT_CHIMNEY_WIDTH_MM } from '../model/factories'
import type { Point } from '../model/types'
import { poseFlushOn, type ChimneyPose, type ChimneyWallSnapQuery } from './chimney-pose'
import type { WallFaceLine } from './wall-face-lines'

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

function reversed({ near, far }: FaceEnd): FaceEnd {
  return { near: far, far: near }
}

/** `end` with its near point moved to where the straight wall ends. */
function cornerEndOfStraightWall(end: FaceEnd, faces: readonly WallFaceLine[]): FaceEnd {
  return reversed(alongStraightWall(reversed(end), faces))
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
    .map((end) => cornerEndOfStraightWall(end, query.faces))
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
 * The pose of the stack set into the corner that `raw` reaches at an end of the straight wall of
 * `face`; undefined when no corner lies within the tolerance.
 */
export function chimneyPoseInCorner(
  raw: Point,
  face: WallFaceLine,
  query: ChimneyWallSnapQuery,
): ChimneyPose | undefined {
  const corner = faceCorner(raw, face, query)
  return corner === undefined ? undefined : poseInCorner(face, corner)
}
