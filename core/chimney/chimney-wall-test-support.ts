import { expect } from 'vitest'
import { rotatePoint } from '../geometry/point'
import { createWall } from '../model/factories'
import type { Point, Wall } from '../model/types'
import type { ChimneyPose } from './chimney-pose'

export const RECTANGLE_EAST_MM = 8000
export const RECTANGLE_NORTH_MM = 6000
export const WALL_THICKNESS_MM = 200
export const SNAP_RADIUS_MM = 150
export const HALF_DEPTH_MM = 305
const PRECISION = 6

const ORIGIN: Point = { x: 0, y: 0 }

/**
 * Four walls 200 mm thick on the center lines of an 8000 by 6000 mm rectangle, counterclockwise from
 * the origin, so the positive side of each wall faces the room. A turn rotates the whole story about
 * the origin.
 */
export function closedRectangleWalls(turnRadians = 0): Wall[] {
  const corners: Point[] = [
    { x: 0, y: 0 },
    { x: RECTANGLE_EAST_MM, y: 0 },
    { x: RECTANGLE_EAST_MM, y: RECTANGLE_NORTH_MM },
    { x: 0, y: RECTANGLE_NORTH_MM },
  ].map((corner) => rotatePoint(corner, ORIGIN, turnRadians))
  return corners.map((corner, index) =>
    createWall(corner, corners[(index + 1) % corners.length]!, {
      id: `wall-${index}`,
      thickness: WALL_THICKNESS_MM,
    }),
  )
}

export function expectPose(
  pose: Pick<ChimneyPose, 'position' | 'rotation'> | undefined,
  position: Point,
  rotation: number,
): void {
  expect(pose).toBeDefined()
  expect(pose!.position.x).toBeCloseTo(position.x, PRECISION)
  expect(pose!.position.y).toBeCloseTo(position.y, PRECISION)
  expect(pose!.rotation).toBeCloseTo(rotation, PRECISION)
}

/**
 * The faces in several orders: as built, reversed, rotated by one, and interleaved from both ends.
 * A result that depends on the order of the faces shows up as a difference between these.
 */
export function faceOrders<T>(faces: readonly T[]): { order: string; ordered: T[] }[] {
  const interleaved = faces.map((_, index) =>
    index % 2 === 0 ? faces[index / 2]! : faces[faces.length - 1 - (index - 1) / 2]!,
  )
  return [
    { order: 'as built', ordered: [...faces] },
    { order: 'reversed', ordered: [...faces].reverse() },
    { order: 'rotated by one', ordered: [...faces.slice(1), ...faces.slice(0, 1)] },
    { order: 'interleaved', ordered: interleaved },
  ]
}
