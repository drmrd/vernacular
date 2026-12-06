import { rotatePoint } from '../geometry/point'
import type { Chimney, Point } from '../model/types'

/** Footprint corners in world millimeters, counterclockwise from local (-width / 2, -depth / 2). */
export function chimneyFootprintCorners(chimney: Chimney): [Point, Point, Point, Point] {
  const { position, width, depth, rotation } = chimney
  const halfWidth = width / 2
  const halfDepth = depth / 2
  const local: [Point, Point, Point, Point] = [
    { x: position.x - halfWidth, y: position.y - halfDepth },
    { x: position.x + halfWidth, y: position.y - halfDepth },
    { x: position.x + halfWidth, y: position.y + halfDepth },
    { x: position.x - halfWidth, y: position.y + halfDepth },
  ]
  return local.map((corner) => rotatePoint(corner, position, rotation)) as [
    Point,
    Point,
    Point,
    Point,
  ]
}
