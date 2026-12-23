import { createWall, type Point, type Wall } from '../../core'

export const HARNESS_WALL_THICKNESS_MM = 200

/**
 * The walls along a run of corners, 200 mm thick, one per consecutive pair. Ids are the prefix
 * and the segment's name, or its index when no names are given.
 */
export function wallRun(
  corners: readonly Point[],
  prefix: string,
  names: readonly string[] = [],
): Wall[] {
  return corners.slice(0, -1).map((start, index) =>
    createWall(start, corners[index + 1] as Point, {
      id: `${prefix}-${names[index] ?? index}`,
      thickness: HARNESS_WALL_THICKNESS_MM,
    }),
  )
}

/** The walls round a closed outline, the last running back to the first corner. */
export function closedWalls(outline: readonly Point[], prefix: string): Wall[] {
  return wallRun([...outline, outline[0] as Point], prefix)
}
