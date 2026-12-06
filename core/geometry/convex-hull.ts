import type { Point } from '../model/types'
import { distance } from './point'
import { LENGTH_TOLERANCE_MM, pointsCoincide } from './tolerance'
import { subtract } from './vector'

const MINIMUM_CORNERS = 3
const LAST_TWO_OF_CHAIN = -2

function crossProduct(a: Point, b: Point): number {
  return a.x * b.y - a.y * b.x
}

/** Whether `middle` sticks out to the right of the line `before -> next` by more than the tolerance. */
function isCorner(before: Point, middle: Point, next: Point): boolean {
  const offset = crossProduct(subtract(next, before), subtract(middle, before))
  return offset < -LENGTH_TOLERANCE_MM * distance(before, next)
}

function lastIsNotCorner(chain: readonly Point[], next: Point): boolean {
  const [before, last] = chain.slice(LAST_TWO_OF_CHAIN)
  return before !== undefined && last !== undefined && !isCorner(before, last, next)
}

/** One side of the hull, walked in the given order: the corners that turn left all the way. */
function hullChain(points: readonly Point[]): Point[] {
  const chain: Point[] = []
  for (const point of points) {
    while (lastIsNotCorner(chain, point)) chain.pop()
    chain.push(point)
  }
  return chain
}

function sortedWithoutCoincident(points: readonly Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y)
  return sorted.filter((point, index) => {
    const previous = sorted[index - 1]
    return previous === undefined || !pointsCoincide(previous, point)
  })
}

/** The corners of the convex hull, counterclockwise, with no corner on a line between its neighbors. */
export function convexHull(points: readonly Point[]): Point[] {
  const sorted = sortedWithoutCoincident(points)
  const lower = hullChain(sorted)
  const upper = hullChain(sorted.reverse())
  const corners = [...lower.slice(0, -1), ...upper.slice(0, -1)]
  return corners.length < MINIMUM_CORNERS ? [] : corners
}
