import { createWall } from '../model/factories'
import type { Point, Wall } from '../model/types'

export const WALL_THICKNESS_MM = 200
export const STORY_WIDTH_MM = 8000
export const STORY_DEPTH_MM = 6000
/** The y of the front wall's outer face, where a porch on the front of the story attaches. */
export const FRONT_FACE_Y_MM = -100

export function wall(id: string, start: Point, end: Point): Wall {
  return createWall(start, end, { id, thickness: WALL_THICKNESS_MM })
}

/** The four walls of a rectangular story, from the origin to its far corner. */
export function storyWalls(): Wall[] {
  const corners: Point[] = [
    { x: 0, y: 0 },
    { x: STORY_WIDTH_MM, y: 0 },
    { x: STORY_WIDTH_MM, y: STORY_DEPTH_MM },
    { x: 0, y: STORY_DEPTH_MM },
  ]
  return corners.map((corner, index) =>
    wall(`wall-${index}`, corner, corners[(index + 1) % corners.length] as Point),
  )
}
