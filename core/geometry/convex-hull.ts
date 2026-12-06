import type { Point } from '../model/types'
import { pointOnSegment } from './segment'
import { LENGTH_TOLERANCE_MM } from './tolerance'
import { crossProduct, subtract } from './vector'

const MINIMUM_CORNERS = 3

/** Whether the path `before -> middle -> next` turns strictly left at `middle`, with no tolerance. */
function turnsLeft(before: Point, middle: Point, next: Point): boolean {
  return crossProduct(subtract(middle, before), subtract(next, before)) > 0
}

function lastIsNotCorner(chain: readonly Point[], next: Point): boolean {
  const before = chain[chain.length - 2]
  const last = chain[chain.length - 1]
  return before !== undefined && last !== undefined && !turnsLeft(before, last, next)
}

/** One side of the exact hull, walked in the given order: the corners that turn left all the way. */
function hullChain(points: readonly Point[]): Point[] {
  const chain: Point[] = []
  for (const point of points) {
    while (lastIsNotCorner(chain, point)) chain.pop()
    chain.push(point)
  }
  return chain
}

function liesOnSideBetweenNeighbors(
  corners: readonly Point[],
  index: number,
  tolerance: number,
): boolean {
  const before = corners.at(index - 1)
  const corner = corners[index]
  const after = corners.at((index + 1) % corners.length)
  return (
    before !== undefined &&
    corner !== undefined &&
    after !== undefined &&
    pointOnSegment(corner, before, after, tolerance)
  )
}

/**
 * Drops corners within the tolerance of the side between their neighbors, one at a time
 * around the closed ring, until no such corner is left. A corner close to a neighbor is on that side too.
 * Removal is greedy: on input sampled far below the tolerance, dropped points can lie more than the
 * tolerance outside the result. It stops at three corners.
 */
export function withoutCornersOnSides(corners: readonly Point[], tolerance: number): Point[] {
  const remaining = [...corners]
  let removed = true
  while (removed && remaining.length >= MINIMUM_CORNERS) {
    const index = remaining.findIndex((_, cornerIndex) =>
      liesOnSideBetweenNeighbors(remaining, cornerIndex, tolerance),
    )
    removed = index >= 0
    if (removed) remaining.splice(index, 1)
  }
  return remaining
}

/** The corners of the convex hull, counterclockwise, with no corner on a line between its neighbors. */
export function convexHull(points: readonly Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y)
  const lower = hullChain(sorted)
  const upper = hullChain([...sorted].reverse())
  const corners = withoutCornersOnSides(
    [...lower.slice(0, -1), ...upper.slice(0, -1)],
    LENGTH_TOLERANCE_MM,
  )
  return corners.length < MINIMUM_CORNERS ? [] : corners
}
