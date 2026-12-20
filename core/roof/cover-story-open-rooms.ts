import type { Point } from '../model/types'
import { convexParts } from '../geometry/convex-parts'
import { subtractConvexPolygons } from '../geometry/convex-subtract'
import { maximalRectangles } from '../geometry/maximal-rectangles'
import { distance } from '../geometry/point'
import { polygonArea, polygonPerimeter } from '../geometry/polygon'
import { isDegenerateFace, OUTLINE_TOLERANCE_MM } from '../geometry/tolerance'

/**
 * A room open to the sky, such as a Courtyard or Light Well: its outer polygon reaches the center
 * lines of its walls, and its clear polygon is the open area inside the wall faces.
 */
export interface OpenRoomArea {
  readonly outerPolygon: readonly Point[]
  readonly clearPolygon: readonly Point[]
}

function totalArea(pieces: readonly (readonly Point[])[]): number {
  return pieces.reduce((sum, piece) => sum + Math.abs(polygonArea(piece)), 0)
}

function areaInside(
  pieces: readonly (readonly Point[])[],
  regionParts: readonly (readonly Point[])[],
): number {
  const outside = pieces.flatMap((piece) => subtractConvexPolygons(piece, regionParts))
  return totalArea(pieces) - totalArea(outside)
}

function rectangleWidth(corners: readonly Point[]): number {
  const [first, second, third] = corners
  if (!first || !second || !third) return 0
  return Math.min(distance(first, second), distance(second, third))
}

/**
 * The maximal rectangles of a story with open rooms, the clear areas of the open rooms left out,
 * without the rectangles that roof no covered room. Narrowest first, a rectangle is dropped when
 * the part of it that no other kept rectangle covers has no area inside the covered rooms, so a
 * garden wall that only holds an open room stays bare. A rectangle is dropped whole, never trimmed.
 */
export function rectanglesOverCoveredRooms(
  coveredOuterPolygons: readonly (readonly Point[])[],
  openRooms: readonly OpenRoomArea[],
): Point[][] {
  const rectangles = maximalRectangles(
    [...coveredOuterPolygons, ...openRooms.map((room) => room.outerPolygon)],
    OUTLINE_TOLERANCE_MM,
    openRooms.map((room) => room.clearPolygon),
  )
  const coveredParts = coveredOuterPolygons.flatMap(convexParts)
  const kept = new Set(rectangles)
  const narrowestFirst = [...rectangles].sort((a, b) => rectangleWidth(a) - rectangleWidth(b))
  for (const rectangle of narrowestFirst) {
    const others = [...kept].filter((other) => other !== rectangle)
    const ownPart = subtractConvexPolygons(rectangle, others)
    const coveredArea = areaInside(ownPart, coveredParts)
    if (isDegenerateFace(coveredArea, polygonPerimeter(rectangle), OUTLINE_TOLERANCE_MM)) {
      kept.delete(rectangle)
    }
  }
  return rectangles.filter((rectangle) => kept.has(rectangle))
}
