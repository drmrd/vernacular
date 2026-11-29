import {
  distance,
  pathEnd,
  pathStart,
  wallPath,
  type Point,
  type WallEnd,
  type WallSceneNode,
} from '../../core'

/** The endpoint of `wall` within `toleranceMm` of `point`, or null; the nearer wins on a tie. */
export function pickWallEndpoint(
  wall: WallSceneNode,
  point: Point,
  toleranceMm: number,
): WallEnd | null {
  const path = wallPath(wall)
  const distanceToStart = distance(point, pathStart(path))
  const distanceToEnd = distance(point, pathEnd(path))
  if (distanceToStart > toleranceMm && distanceToEnd > toleranceMm) {
    return null
  }
  // The nearer endpoint wins; on an exact tie `start` wins because the
  // comparison is strict, so `end` is chosen only when it is strictly nearer.
  const endIsNearer = distanceToEnd < distanceToStart
  return endIsNearer ? 'end' : 'start'
}
