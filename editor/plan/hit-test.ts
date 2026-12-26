import { distancePastWallEnd, distanceToWallBody, type Point, type WallSceneNode } from '../../core'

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
  let bestPastEnd = Infinity
  for (const wall of walls) {
    const distance = distanceToWallBody(wall, point, tolerance)
    if (distance === null || distance > bestDistance) continue
    const pastEnd = distancePastWallEnd(wall, point)
    // On a full tie the later (more recently drawn) wall wins.
    if (distance < bestDistance || pastEnd <= bestPastEnd) {
      bestDistance = distance
      bestPastEnd = pastEnd
      bestId = wall.id
    }
  }
  return bestId
}
