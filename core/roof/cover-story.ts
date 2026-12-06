import type { Point } from '../model/types'
import type { Roof } from '../model/roof'
import { convexHull } from '../geometry/convex-hull'
import { distance } from '../geometry/point'
import { OUTLINE_TOLERANCE_MM, onOneLine } from '../geometry/tolerance'
import { crossProduct, dot, subtract, unit } from '../geometry/vector'
import { createRoof } from './create-roof'
import { acceptedRoof } from './roof-rules'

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

function cornerAt(corners: readonly Point[], index: number): Point {
  const count = corners.length
  // The wrapped index is in bounds for any corner that has an index; the ?? only satisfies
  // noUncheckedIndexedAccess and never runs.
  return corners[(index + count) % count] ?? { x: 0, y: 0 }
}

/** Whether the corner lies within the tolerance of the line through its two neighbors. */
function isHidden(corners: readonly Point[], index: number): boolean {
  const corner = cornerAt(corners, index)
  const before = cornerAt(corners, index - 1)
  const after = cornerAt(corners, index + 1)
  // A zero-length segment at the corner asks how far the corner is from the neighbors' line.
  return onOneLine(corner, corner, before, after, OUTLINE_TOLERANCE_MM)
}

/**
 * The hull without its hidden corners, dropped one at a time so that each corner is checked
 * against the corners still kept.
 */
function withoutHiddenCorners(hull: readonly Point[]): Point[] {
  const corners = [...hull]
  let index = 0
  while (index < corners.length) {
    if (isHidden(corners, index)) corners.splice(index, 1)
    else index += 1
  }
  return corners
}

/**
 * The roof bodies that cover a story, from the outer polygons of its rooms. A hull corner within
 * the outline tolerance of the line through its neighbors is no roof corner, and a story whose roof
 * the roof rules refuse, such as one beyond the supported extent, gets no roof.
 */
export function coverStoryRoofs(
  outerPolygons: readonly (readonly Point[])[],
  values: RoofStartingValues,
): Roof[] {
  const hull = convexHull(outerPolygons.flat())
  const roomSides = outerPolygons.flatMap(sidesOf)
  const coversHull = sidesOf(hull).every((hullSide) => isCovered(hullSide, roomSides))
  if (hull.length === 0 || !coversHull) return []
  const roof = acceptedRoof(
    createRoof({
      edges: withoutHiddenCorners(hull).map((start) => ({ start })),
      pitch: values.pitch,
      overhang: values.overhang,
    }),
  )
  return roof ? [roof] : []
}
