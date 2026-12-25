import { JOIN_DISTANCE_MM } from '../geometry/tolerance'
import { distance } from '../geometry/point'
import { crossProduct, dot, leftNormal, shift, subtract, unit } from '../geometry/vector'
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

/** The sine of the largest angle, about 1 degree, at which two pieces count as one straight wall. */
const STRAIGHT_WALL_SINE = 0.0175

/** Whether `face` runs in `direction` or against it, give or take a slightly crooked joint. */
function runsStraightAlong(direction: Point, face: WallFaceLine): boolean {
  const run = subtract(face.end, face.start)
  const lengths = Math.hypot(run.x, run.y) * Math.hypot(direction.x, direction.y)
  return Math.abs(crossProduct(run, direction)) <= STRAIGHT_WALL_SINE * lengths
}

/**
 * Where the straight wall that runs from `near` to `far` ends. A wall has one face per piece, and it
 * is split wherever another wall joins it, even on its far side. Every piece is held against the
 * direction of the first one, so a wall that curves in small steps does not count as straight.
 */
function endOfStraightWall(
  { near, far }: FaceEnd,
  faces: readonly WallFaceLine[],
  direction = subtract(far, near),
): Point {
  const next = faces
    .filter((face) => runsStraightAlong(direction, face))
    .flatMap(endsOf)
    .find(
      (piece) =>
        distance(far, piece.near) <= JOIN_DISTANCE_MM &&
        dot(subtract(piece.far, far), direction) > 0,
    )
  return next === undefined ? far : endOfStraightWall(next, faces, direction)
}

/** The pieces of one wall face, each one joined to the far end of the piece before it. */
type JoinedPieces = readonly [FaceEnd, ...FaceEnd[]]

/**
 * The cosine of the largest turn, about 53 degrees, at which a face still goes on as the same wall.
 * It lets a bend of 45 degrees through, and it stops well before the square corner of a closet.
 */
const LEAST_ONWARD_COSINE = 0.6

/**
 * The least rise away from the face of the stack, as a share of its length, at which a later piece
 * still counts: the sine of about 10 degrees. A flatter piece is the front wall of a closet and not
 * the wall that leans over the stack.
 */
const LEAST_RISE_SHARE = 0.17

/**
 * `first` with the pieces that go on from its far end. A piece may lie a little off the line of the
 * one before it or bend away from it, but it may not turn a corner away from the direction of
 * `first`, and it has to rise along `outward`, away from the face of the stack.
 */
function joinedPieces(
  first: FaceEnd,
  faces: readonly WallFaceLine[],
  outward: Point,
): JoinedPieces {
  const direction = unit(subtract(first.far, first.near))
  const piecesFrom = (piece: FaceEnd): JoinedPieces => {
    const next = faces.flatMap(endsOf).find(({ near, far }) => {
      const step = subtract(far, piece.far)
      const length = Math.hypot(step.x, step.y)
      return (
        distance(piece.far, near) <= JOIN_DISTANCE_MM &&
        dot(step, direction) > LEAST_ONWARD_COSINE * length &&
        dot(step, outward) > LEAST_RISE_SHARE * length
      )
    })
    return next === undefined ? [piece] : [piece, ...piecesFrom(next)]
  }
  return piecesFrom(first)
}

/** The walls of `others` that start at `corner` and meet `face` at an angle there. */
function wallsMeetingAt(
  corner: Point,
  face: WallFaceLine,
  others: readonly WallFaceLine[],
): readonly JoinedPieces[] {
  const direction = subtract(face.end, face.start)
  return others
    .filter((other) => !runsStraightAlong(direction, other))
    .flatMap(endsOf)
    .filter((otherEnd) => distance(corner, otherEnd.near) <= JOIN_DISTANCE_MM)
    .map((otherEnd) => joinedPieces(otherEnd, others, leftNormal(face.start, face.end)))
}

/** The end of a straight wall face at a corner, with the other walls that meet it there. */
interface FaceCorner {
  readonly corner: Point
  /** The unit direction of the face away from the corner. */
  readonly alongFace: Point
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
    .map(({ near, far }) => ({
      corner: endOfStraightWall({ near: far, far: near }, query.faces),
      alongFace: unit(subtract(far, near)),
    }))
    .map(({ corner, alongFace }) => ({
      corner,
      alongFace,
      otherWalls: wallsMeetingAt(corner, face, query.faces),
      reachMm: distance(raw, corner),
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
    riseMm: dot(subtract(point, face.start), outward),
  })
  if (offsetOf(otherWall[0].far).riseMm <= 0) return 0
  const runs = otherWall
    .map(({ near, far }) => ({ near: offsetOf(near), far: offsetOf(far) }))
    .filter(({ near }) => near.riseMm < DEFAULT_CHIMNEY_DEPTH_MM)
    .map(({ near, far }) => runBesideStackMm(near, far))
  return Math.max(0, ...runs)
}

/**
 * The stack flush against `face`, as near the corner as the other walls that meet there let it. The
 * corner of a slightly crooked wall lies off the line of `face`, so it is moved onto that line.
 */
function poseInCorner(
  face: WallFaceLine,
  { corner, alongFace, otherWalls }: FaceCorner,
): ChimneyPose {
  const clearances = otherWalls.map((otherWall) => clearanceMm(face, alongFace, otherWall))
  const reachMm = DEFAULT_CHIMNEY_WIDTH_MM / 2 + Math.max(...clearances)
  const cornerRunMm = dot(subtract(corner, face.start), alongFace)
  return poseFlushOn(face, shift(face.start, alongFace, cornerRunMm + reachMm))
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
