import { rotatePoint } from '../geometry/point'
import { createWall } from '../model/factories'
import type { Point, Wall } from '../model/types'

export const RECTANGLE_EAST_MM = 8000
export const RECTANGLE_NORTH_MM = 6000
export const WALL_THICKNESS_MM = 200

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
