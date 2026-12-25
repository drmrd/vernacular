import { JOIN_DISTANCE_MM, LENGTH_TOLERANCE_MM, STRAIGHT_WALL_SINE } from '../geometry/tolerance'
import { distance } from '../geometry/point'
import { nearestPointOnSegment } from '../geometry/segment'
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

/** The end of a straight wall face at a corner where other walls meet it. */
interface FaceCorner {
  readonly corner: Point
  /** The unit direction of the face away from the corner. */
  readonly alongFace: Point
  /** How far the near side of the stack stays from the corner to be clear of the other walls. */
  readonly clearanceMm: number
  /** The length of the whole straight wall that ends at the corner. */
  readonly wallLengthMm: number
}

/** The ends of the straight wall of `face` where another face turns a corner. */
function faceCorners(face: WallFaceLine, faces: readonly WallFaceLine[]): readonly FaceCorner[] {
  return endsOf(face).flatMap(({ near, far }) => {
    const corner = endOfStraightWall({ near: far, far: near }, faces)
    const alongFace = unit(subtract(far, near))
    const clearances = wallsMeetingAt(corner, face, faces).map((otherWall) =>
      clearanceMm(face, alongFace, otherWall),
    )
    return clearances.length === 0
      ? []
      : [
          {
            corner,
            alongFace,
            clearanceMm: Math.max(...clearances),
            wallLengthMm: distance(corner, endOfStraightWall({ near, far }, faces)),
          },
        ]
  })
}

/** How far from the corner, along the face, the center of a stack set into it lies. */
function centerRunMm(corner: FaceCorner): number {
  return DEFAULT_CHIMNEY_WIDTH_MM / 2 + corner.clearanceMm
}

/**
 * Whether another wall leans over the face at the corner. A wall that stands square to the face, or
 * leans away from it, does not.
 */
function isSharp(corner: FaceCorner): boolean {
  return corner.clearanceMm > LENGTH_TOLERANCE_MM
}

/** Whether a stack moved clear of a sharp corner would have its center past the end of the straight wall. */
function isWallTooShortToStandClear(corner: FaceCorner): boolean {
  return isSharp(corner) && centerRunMm(corner) > corner.wallLengthMm
}

/** Whether a stack centered opposite `foot` would reach into the other wall at a sharp corner. */
function reachesIntoLeaningWall(foot: Point, corner: FaceCorner): boolean {
  const footRunMm = dot(subtract(foot, corner.corner), corner.alongFace)
  return isSharp(corner) && footRunMm < centerRunMm(corner)
}

/**
 * The corner of `face` that sets the place of the stack: the nearest to `raw` of those within the
 * tolerance and those whose other wall is in the way of a stack opposite `raw`. A sharp corner that
 * would move the stack past the end of its wall is left out.
 */
function cornerForStack(
  raw: Point,
  face: WallFaceLine,
  query: ChimneyWallSnapQuery,
): FaceCorner | undefined {
  const foot = nearestPointOnSegment(raw, face.start, face.end)
  const reachMm = ({ corner }: FaceCorner): number => distance(raw, corner)
  return faceCorners(face, query.faces)
    .filter((corner) => !isWallTooShortToStandClear(corner))
    .filter(
      (corner) => reachMm(corner) <= query.toleranceMm || reachesIntoLeaningWall(foot, corner),
    )
    .reduce<FaceCorner | undefined>(
      (best, corner) => (best === undefined || reachMm(corner) < reachMm(best) ? corner : best),
      undefined,
    )
}

/**
 * The stack flush against `face`, as near the corner as the other walls that meet there let it. The
 * corner of a slightly crooked wall lies off the line of `face`, so it is moved onto that line.
 */
function poseInCorner(face: WallFaceLine, corner: FaceCorner): ChimneyPose {
  const cornerRunMm = dot(subtract(corner.corner, face.start), corner.alongFace)
  return poseFlushOn(face, shift(face.start, corner.alongFace, cornerRunMm + centerRunMm(corner)))
}

/**
 * The pose of the stack set into a corner at an end of the straight wall of `face`, when `raw`
 * reaches that corner or when the corner is so sharp that a stack opposite `raw` would stand inside
 * the other wall; undefined when neither holds, or when the wall is too short for a sharp corner.
 */
export function chimneyPoseInCorner(
  raw: Point,
  face: WallFaceLine,
  query: ChimneyWallSnapQuery,
): ChimneyPose | undefined {
  const corner = cornerForStack(raw, face, query)
  return corner === undefined ? undefined : poseInCorner(face, corner)
}
