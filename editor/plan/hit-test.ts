import { distanceToWallBody, type Point, type WallSceneNode } from '../../core'

/**
 * The keyboard, which has no pointer, reaches a wall on its body or within this many millimeters of
 * its centerline.
 */
export const DEFAULT_HIT_TOLERANCE_MM = 150

export function hitTestWalls(
  walls: WallSceneNode[],
  point: Point,
  tolerance: number,
): string | null {
  let bestId: string | null = null
  let bestDistance = Infinity
  for (const wall of walls) {
    const distance = distanceToWallBody(wall, point, tolerance)
    // <= so that on equal distance the later (more recently drawn) wall wins.
    if (distance !== null && distance <= bestDistance) {
      bestDistance = distance
      bestId = wall.id
    }
  }
  return bestId
}
