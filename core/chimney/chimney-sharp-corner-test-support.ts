import { expect } from 'vitest'
import { rotatePoint } from '../geometry/point'
import { createWall } from '../model/factories'
import type { Point, Wall } from '../model/types'
import { placedChimneyFootprint } from './chimney-placement'
import type { ChimneyPose } from './chimney-pose'
import { chimneyPoseAgainstWall } from './chimney-wall-snap'
import { floorOf, PRECISION, SNAP_RADIUS_MM, WALL_THICKNESS_MM } from './chimney-wall-test-support'
import { wallFaceLines } from './wall-face-lines'

export const ORIGIN: Point = { x: 0, y: 0 }
export const LONG_WALL_MM = 4000
export const FACE_OFFSET_MM = WALL_THICKNESS_MM / 2
export const BEHIND_A_FACE_TOLERANCE_MM = 0.01

const HALF_TURN_DEGREES = 180

export const radiansOf = (degrees: number): number => (degrees * Math.PI) / HALF_TURN_DEGREES

/** A wall face that leaves a corner: its direction from there, and the direction out of the wall. */
export interface CornerFace {
  readonly corner: Point
  readonly along: Point
  readonly out: Point
}

export function pointFrom(
  { corner, along, out }: CornerFace,
  alongMm: number,
  outMm: number,
): Point {
  return {
    x: corner.x + along.x * alongMm + out.x * outMm,
    y: corner.y + along.y * alongMm + out.y * outMm,
  }
}

/**
 * The faces of two walls that leave the origin, the first along the x axis and the second at
 * `degrees` from it. `side` 1 gives the two faces of the corner of `degrees`, and -1 the two faces
 * on the other side of both walls.
 */
export function facesAt(degrees: number, side: 1 | -1): [CornerFace, CornerFace] {
  const angle = radiansOf(degrees)
  const along = { x: Math.cos(angle), y: Math.sin(angle) }
  const corner = {
    x: (side * FACE_OFFSET_MM) / Math.tan(angle / 2),
    y: side * FACE_OFFSET_MM,
  }
  return [
    { corner, along: { x: 1, y: 0 }, out: { x: 0, y: side } },
    { corner, along, out: { x: side * along.y, y: -side * along.x } },
  ]
}

export interface Figure {
  readonly degrees: number
  readonly secondLengthMm?: number
  readonly turnDegrees?: number
}

export function wallsOf({
  degrees,
  secondLengthMm = LONG_WALL_MM,
  turnDegrees = 0,
}: Figure): Wall[] {
  const ends = [
    { x: LONG_WALL_MM, y: 0 },
    rotatePoint({ x: secondLengthMm, y: 0 }, ORIGIN, radiansOf(degrees)),
  ]
  return ends.map((end, index) =>
    createWall(ORIGIN, rotatePoint(end, ORIGIN, radiansOf(turnDegrees)), {
      id: `wall-${index}`,
      thickness: WALL_THICKNESS_MM,
    }),
  )
}

/** The pose for a pointer given in the unturned figure, in the plan of the turned one. */
export function poseFor(pointer: Point, figure: Figure): ChimneyPose {
  const pose = chimneyPoseAgainstWall(
    rotatePoint(pointer, ORIGIN, radiansOf(figure.turnDegrees ?? 0)),
    { faces: wallFaceLines(floorOf(wallsOf(figure))), toleranceMm: SNAP_RADIUS_MM },
  )
  expect(pose).toBeDefined()
  return pose as ChimneyPose
}

/** A stack's center and rotation in the unturned figure. */
export interface Placed {
  readonly position: Point
  readonly degrees: number
}

/** Within half a millimeter of the place, turned with the figure. */
export function expectStack(
  pose: ChimneyPose,
  figure: Figure,
  { position, degrees }: Placed,
): void {
  const turnDegrees = figure.turnDegrees ?? 0
  const expected = rotatePoint(position, ORIGIN, radiansOf(turnDegrees))
  expect(pose.position.x).toBeCloseTo(expected.x, 0)
  expect(pose.position.y).toBeCloseTo(expected.y, 0)
  expect(pose.rotation).toBeCloseTo(radiansOf(degrees + turnDegrees), PRECISION)
}

/** How far the stack reaches behind the face, in millimeters; 0 or less when it stands clear. */
export function depthBehind(
  { corner, out }: CornerFace,
  pose: ChimneyPose,
  turnDegrees: number,
): number {
  const clearances = placedChimneyFootprint(pose).map((footprintCorner) => {
    const local = rotatePoint(footprintCorner, ORIGIN, -radiansOf(turnDegrees))
    return (local.x - corner.x) * out.x + (local.y - corner.y) * out.y
  })
  return -Math.min(...clearances)
}
