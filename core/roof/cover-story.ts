import type { Point } from '../model/types'
import type { Roof } from '../model/roof'
import { convexHull, withoutCornersOnSides } from '../geometry/convex-hull'
import { convexParts } from '../geometry/convex-parts'
import { subtractConvexPolygons } from '../geometry/convex-subtract'
import { maximalRectangles } from '../geometry/maximal-rectangles'
import { distance } from '../geometry/point'
import { polygonArea, polygonPerimeter } from '../geometry/polygon'
import { isDegenerateFace, LENGTH_TOLERANCE_MM, OUTLINE_TOLERANCE_MM } from '../geometry/tolerance'
import { boundarySideLengths, isOneOverlappingGroup } from '../geometry/rectangle-union'
import { crossProduct, dot, subtract, unit } from '../geometry/vector'
import { createRoof } from './create-roof'
import { acceptedRoof } from './roof-rules'

/**
 * The shortest side a story outline may have for "Cover this story" to roof it with one body for
 * each rectangle: a design limit, since a shorter side makes a sliver of a roof body.
 */
export const MINIMUM_COVER_STORY_SIDE_MM = 300

export interface RoofStartingValues {
  pitch: number
  overhang: number
}

interface Side {
  start: Point
  end: Point
}

function sidesOf(polygon: readonly Point[]): Side[] {
  return polygon.map((start, index) => ({
    start,
    end: polygon[(index + 1) % polygon.length] ?? start,
  }))
}

function liesOnLine(side: Side, origin: Point, direction: Point): boolean {
  return [side.start, side.end].every(
    (point) => Math.abs(crossProduct(direction, subtract(point, origin))) <= OUTLINE_TOLERANCE_MM,
  )
}

/**
 * Whether the room sides that lie on a hull side's line cover the side from end to end, gaps within
 * the tolerance. The hull keeps corners just off a side, so walls out of line within the tolerance
 * still lie on it.
 */
function isCovered(hullSide: Side, roomSides: readonly Side[]): boolean {
  const direction = unit(subtract(hullSide.end, hullSide.start))
  const length = distance(hullSide.start, hullSide.end)
  const spans = roomSides
    .filter((side) => liesOnLine(side, hullSide.start, direction))
    .map((side) => {
      const clamp = (value: number) => Math.min(Math.max(value, 0), length)
      const a = clamp(dot(subtract(side.start, hullSide.start), direction))
      const b = clamp(dot(subtract(side.end, hullSide.start), direction))
      return { from: Math.min(a, b), to: Math.max(a, b) }
    })
    .sort((a, b) => a.from - b.from)
  const reached = spans.reduce(
    (covered, span) =>
      span.from <= covered + OUTLINE_TOLERANCE_MM ? Math.max(covered, span.to) : covered,
    0,
  )
  return reached >= length - OUTLINE_TOLERANCE_MM
}

/**
 * Whether the rooms leave no courtyard in the hull: what is left of it after the convex parts of the
 * rooms are taken out is no wider than the outline tolerance on average, a gap between rooms or a
 * corner cut short.
 */
function leavesNoCourtyard(
  hull: readonly Point[],
  outerPolygons: readonly (readonly Point[])[],
): boolean {
  return subtractConvexPolygons(hull, outerPolygons.flatMap(convexParts)).every((piece) =>
    isDegenerateFace(polygonArea(piece), polygonPerimeter(piece), OUTLINE_TOLERANCE_MM),
  )
}

/**
 * One roof body for each maximal rectangle of a right-angle story, or none unless the rectangles
 * form one outline whose sides are all at least the minimum long and the roof rules accept every
 * body.
 */
function rightAngleRoofs(
  outerPolygons: readonly (readonly Point[])[],
  values: RoofStartingValues,
): Roof[] {
  const rectangles = maximalRectangles(outerPolygons, OUTLINE_TOLERANCE_MM)
  if (rectangles.length === 0) return []
  const isOneOutline =
    isOneOverlappingGroup(rectangles) &&
    boundarySideLengths(rectangles).every(
      (length) => length >= MINIMUM_COVER_STORY_SIDE_MM - LENGTH_TOLERANCE_MM,
    )
  if (!isOneOutline) return []
  const roofs = rectangles.flatMap((corners) => {
    const roof = acceptedRoof(
      createRoof({
        edges: corners.map((start) => ({ start })),
        pitch: values.pitch,
        overhang: values.overhang,
      }),
    )
    return roof ? [roof] : []
  })
  return roofs.length === rectangles.length ? roofs : []
}

/**
 * The roof bodies that cover a story, from the outer polygons of its rooms. A story whose rooms
 * leave more than the tolerance of its hull open, such as a ring around a courtyard, gets one roof
 * for each rectangle. A hull corner within the outline tolerance of the side between its neighbors
 * is no roof corner, and a story whose roof the roof rules refuse, such as one beyond the supported
 * extent, gets no roof.
 */
export function coverStoryRoofs(
  outerPolygons: readonly (readonly Point[])[],
  values: RoofStartingValues,
): Roof[] {
  const hull = convexHull(outerPolygons.flat())
  if (hull.length === 0) return []
  const roomSides = outerPolygons.flatMap(sidesOf)
  const coversHull = sidesOf(hull).every((hullSide) => isCovered(hullSide, roomSides))
  if (!coversHull || !leavesNoCourtyard(hull, outerPolygons)) {
    return rightAngleRoofs(outerPolygons, values)
  }
  const roof = acceptedRoof(
    createRoof({
      edges: withoutCornersOnSides(hull, OUTLINE_TOLERANCE_MM).map((start) => ({ start })),
      pitch: values.pitch,
      overhang: values.overhang,
    }),
  )
  return roof ? [roof] : []
}
