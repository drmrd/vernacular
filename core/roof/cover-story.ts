import type { Point } from '../model/types'
import type { Roof } from '../model/roof'
import { convexHull } from '../geometry/convex-hull'
import { distance } from '../geometry/point'
import { pointOnSegment } from '../geometry/segment'
import { OUTLINE_TOLERANCE_MM } from '../geometry/tolerance'
import { dot, subtract, unit } from '../geometry/vector'
import { createRoof } from './create-roof'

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

function liesOn(side: Side, line: Side): boolean {
  return (
    pointOnSegment(side.start, line.start, line.end, OUTLINE_TOLERANCE_MM) &&
    pointOnSegment(side.end, line.start, line.end, OUTLINE_TOLERANCE_MM)
  )
}

/** Whether the room sides that lie on a hull side cover it from end to end, gaps within the tolerance. */
function isCovered(hullSide: Side, roomSides: readonly Side[]): boolean {
  const direction = unit(subtract(hullSide.end, hullSide.start))
  const spans = roomSides
    .filter((side) => liesOn(side, hullSide))
    .map((side) => {
      const from = dot(subtract(side.start, hullSide.start), direction)
      const to = dot(subtract(side.end, hullSide.start), direction)
      return { from: Math.min(from, to), to: Math.max(from, to) }
    })
    .sort((a, b) => a.from - b.from)
  const reached = spans.reduce(
    (covered, span) =>
      span.from <= covered + OUTLINE_TOLERANCE_MM ? Math.max(covered, span.to) : covered,
    0,
  )
  return reached >= distance(hullSide.start, hullSide.end) - OUTLINE_TOLERANCE_MM
}

/** The roof bodies that cover a story, from the outer polygons of its rooms. */
export function coverStoryRoofs(
  outerPolygons: readonly (readonly Point[])[],
  values: RoofStartingValues,
): Roof[] {
  const hull = convexHull(outerPolygons.flat())
  const roomSides = outerPolygons.flatMap(sidesOf)
  const coversHull = sidesOf(hull).every((hullSide) => isCovered(hullSide, roomSides))
  if (hull.length === 0 || !coversHull) return []
  return [
    createRoof({
      edges: hull.map((start) => ({ start })),
      pitch: values.pitch,
      overhang: values.overhang,
    }),
  ]
}
