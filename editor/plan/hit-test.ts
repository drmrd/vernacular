import { distanceToSegment, pathEnd, pathStart, type Point, type WallSceneNode } from '../../core'

/** A click within this many millimeters of a wall centerline selects it. */
export const DEFAULT_HIT_TOLERANCE_MM = 150

export function hitTestWalls(
  walls: WallSceneNode[],
  point: Point,
  tolerance: number,
): string | null {
  let bestId: string | null = null
  let bestDistance = tolerance
  for (const wall of walls) {
    const path = wall.path
    const distance = distanceToSegment(point, pathStart(path), pathEnd(path))
    // <= so that on equal distance the later (more recently drawn) wall wins.
    if (distance <= bestDistance) {
      bestDistance = distance
      bestId = wall.id
    }
  }
  return bestId
}
