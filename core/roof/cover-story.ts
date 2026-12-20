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
import { rectanglesOverCoveredRooms, type OpenRoomArea } from './cover-story-open-rooms'
import { acceptedRoofOn, type RoofStartingValues } from './roof-on-corners'

export type { OpenRoomArea, RoofStartingValues }

/**
 * The shortest side a story outline may have for "Cover this story" to roof it with one body for
 * each rectangle: a design limit, since a shorter side makes a sliver of a roof body. A body
 * narrower than this that the wider bodies do not cover refuses the story too.
 */
export const MINIMUM_COVER_STORY_SIDE_MM = 300

export type StoryCoverRefusal =
  | 'no-rooms'
  | 'slanted-side'
  | 'separate-outlines'
  | 'short-side'
  | 'roof-rule'

export type StoryCover<Refusal = StoryCoverRefusal> =
  | { readonly roofs: Roof[] }
  | { readonly refusal: Refusal }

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

function isRealFace(polygon: readonly Point[]): boolean {
  return !isDegenerateFace(
    Math.abs(polygonArea(polygon)),
    polygonPerimeter(polygon),
    OUTLINE_TOLERANCE_MM,
  )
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
  return subtractConvexPolygons(hull, outerPolygons.flatMap(convexParts)).every(
    (piece) => !isRealFace(piece),
  )
}

function isNarrow(corners: readonly Point[]): boolean {
  const [first, second, third] = corners
  // Every caller passes the four corners of a rectangle, so the guard only satisfies
  // noUncheckedIndexedAccess and never fires.
  if (!first || !second || !third) return false
  const width = Math.min(distance(first, second), distance(second, third))
  return width < MINIMUM_COVER_STORY_SIDE_MM - LENGTH_TOLERANCE_MM
}

function hasSliverBody(rectangles: readonly (readonly Point[])[]): boolean {
  const wide = rectangles.filter((corners) => !isNarrow(corners))
  return rectangles
    .filter(isNarrow)
    .some((narrow) => subtractConvexPolygons(narrow, wide).some(isRealFace))
}

/**
 * One roof body for each maximal rectangle of a right-angle story, or the reason there is none: the
 * rectangles must form one outline whose sides are all at least the minimum long, no body narrower
 * than the minimum may stand where the wider bodies do not cover, and the roof rules must accept
 * every body.
 */
function rightAngleCover(
  rectangles: readonly (readonly Point[])[],
  values: RoofStartingValues,
): StoryCover {
  if (rectangles.length === 0) return { refusal: 'slanted-side' }
  if (!isOneOverlappingGroup(rectangles)) return { refusal: 'separate-outlines' }
  const hasShortSide = boundarySideLengths(rectangles).some(
    (length) => length < MINIMUM_COVER_STORY_SIDE_MM - LENGTH_TOLERANCE_MM,
  )
  if (hasShortSide || hasSliverBody(rectangles)) return { refusal: 'short-side' }
  const roofs = rectangles.flatMap((corners) => {
    const roof = acceptedRoofOn(corners, values)
    return roof ? [roof] : []
  })
  return roofs.length === rectangles.length ? { roofs } : { refusal: 'roof-rule' }
}

/**
 * The roof bodies that cover a story, from the outer polygons of its covered rooms, or the reason it
 * gets none. A story whose rooms leave more than the tolerance of its hull open, such as a ring
 * around a courtyard, gets one roof for each rectangle. A hull corner within the outline tolerance
 * of the side between its neighbors is no roof corner, and a story whose roof the roof rules refuse,
 * such as one beyond the supported extent, gets no roof. An open room, a court open to the sky, is
 * never roofed: a story with one gets one roof for each rectangle around it that roofs a covered
 * room, so the garden walls of a court on the edge of the story stay bare. An open room whose clear
 * polygon has no area is covered.
 */
export function storyCover(
  coveredOuterPolygons: readonly (readonly Point[])[],
  values: RoofStartingValues,
  openRooms: readonly OpenRoomArea[] = [],
): StoryCover {
  const roomsToLeaveOpen = openRooms.filter((room) => isRealFace(room.clearPolygon))
  const outerPolygons = [
    ...coveredOuterPolygons,
    ...openRooms.filter((room) => !isRealFace(room.clearPolygon)).map((room) => room.outerPolygon),
  ]
  if (outerPolygons.length === 0) return { refusal: 'no-rooms' }
  if (roomsToLeaveOpen.length > 0) {
    return rightAngleCover(rectanglesOverCoveredRooms(outerPolygons, roomsToLeaveOpen), values)
  }
  const hull = convexHull(outerPolygons.flat())
  if (hull.length === 0) return { refusal: 'no-rooms' }
  const roomSides = outerPolygons.flatMap(sidesOf)
  const coversHull = sidesOf(hull).every((hullSide) => isCovered(hullSide, roomSides))
  if (!coversHull || !leavesNoCourtyard(hull, outerPolygons)) {
    return rightAngleCover(maximalRectangles(outerPolygons, OUTLINE_TOLERANCE_MM), values)
  }
  const roof = acceptedRoofOn(withoutCornersOnSides(hull, OUTLINE_TOLERANCE_MM), values)
  return roof ? { roofs: [roof] } : { refusal: 'roof-rule' }
}

/** The roof bodies of {@link storyCover}, none when the story gets no roof. */
export function coverStoryRoofs(
  coveredOuterPolygons: readonly (readonly Point[])[],
  values: RoofStartingValues,
  openRooms: readonly OpenRoomArea[] = [],
): Roof[] {
  const cover = storyCover(coveredOuterPolygons, values, openRooms)
  return 'roofs' in cover ? cover.roofs : []
}
