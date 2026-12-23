import { lineIntersection } from '../geometry/segment'
import { leftNormal, shift, subtract, unit } from '../geometry/vector'
import type { Point } from '../model/types'

/** A line as a point on it and its unit direction. */
export interface Line {
  point: Point
  direction: Point
}

/** The line of an edge, from `start` to `end`, moved inward by `inset`. */
export function movedEdgeLine(start: Point, end: Point, inset: number): Line {
  return {
    point: shift(start, leftNormal(start, end), inset),
    direction: unit(subtract(end, start)),
  }
}

/** Where two lines meet, or null when they run parallel. */
export function lineCrossing(first: Line, second: Line): Point | null {
  return lineIntersection(first.point, first.direction, second.point, second.direction)
}

/** The corner between two neighboring edge lines of an accepted outline. */
export function cornerBetween(first: Line, second: Line): Point {
  // Neighboring edges of an accepted outline are never parallel; the fallback only satisfies the type.
  return lineCrossing(first, second) ?? first.point
}
