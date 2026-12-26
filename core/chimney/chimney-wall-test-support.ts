import { expect } from 'vitest'
import type { BayFloor } from '../bay/bay-placement'
import { rotatePoint } from '../geometry/point'
import { createWall } from '../model/factories'
import type { Point, Wall } from '../model/types'
import type { ChimneyPose } from './chimney-pose'
import { wallFaceLines, type WallFaceLine } from './wall-face-lines'

export const RECTANGLE_EAST_MM = 8000
export const RECTANGLE_NORTH_MM = 6000
export const WALL_THICKNESS_MM = 200
export const SNAP_RADIUS_MM = 150
export const HALF_DEPTH_MM = 305
export const PRECISION = 6

const ORIGIN: Point = { x: 0, y: 0 }

/** A floor that holds these walls and, unless `lists` gives them, no opening and no bay. */
export function floorOf(walls: readonly Wall[], lists: Partial<BayFloor> = {}): BayFloor {
  return { walls: [...walls], openings: [], ...lists }
}

/**
 * Four walls 200 mm thick on the center lines of an 8000 by 6000 mm rectangle, counterclockwise
 * from the origin, so the positive side of each wall faces the room. A turn rotates the whole
 * story about the origin.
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

/**
 * The rectangle with its north-east corner cut off by one side at 45 degrees to the others, walls
 * 200 mm thick on the center lines, counterclockwise from the origin.
 */
export function cantedRoomWalls(): Wall[] {
  const corners: Point[] = [
    { x: 0, y: 0 },
    { x: RECTANGLE_EAST_MM, y: 0 },
    { x: RECTANGLE_EAST_MM, y: 4000 },
    { x: 6000, y: RECTANGLE_NORTH_MM },
    { x: 0, y: RECTANGLE_NORTH_MM },
  ]
  return corners.map((corner, index) =>
    createWall(corner, corners[(index + 1) % corners.length]!, {
      id: `canted-${index}`,
      thickness: WALL_THICKNESS_MM,
    }),
  )
}

export function expectPose(pose: ChimneyPose | undefined, position: Point, rotation: number): void {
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

function wallBetween(id: string, start: Point, end: Point): Wall {
  return createWall(start, end, { id, thickness: WALL_THICKNESS_MM })
}

const mainWall = (): Wall => wallBetween('wall-main', { x: 0, y: 0 }, { x: 8000, y: 0 })

/** An 8000 mm wall along the south edge, with a 3000 mm wall rising from its middle. */
export function tJunctionFaces(): readonly WallFaceLine[] {
  return wallFaceLines(
    floorOf([mainWall(), wallBetween('wall-branch', { x: 4000, y: 0 }, { x: 4000, y: 3000 })]),
  )
}

/** The same wall crossed in the middle by a 6000 mm wall running north and south. */
export function crossingFaces(): readonly WallFaceLine[] {
  return wallFaceLines(
    floorOf([mainWall(), wallBetween('wall-cross', { x: 4000, y: -3000 }, { x: 4000, y: 3000 })]),
  )
}
