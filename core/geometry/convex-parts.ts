import type { Point } from '../model/types'
import { withoutCornersOnSides } from './convex-hull'
import { distance } from './point'
import { polygonArea } from './polygon'
import { LENGTH_TOLERANCE_MM } from './tolerance'
import { leftTurn } from './vector'

const TRIANGLE_CORNERS = 3

function triangleAt(ring: readonly Point[], index: number): Point[] {
  const before = ring.at(index - 1)
  const corner = ring[index]
  const after = ring[(index + 1) % ring.length]
  return before && corner && after ? [before, corner, after] : []
}

/**
 * Whether `point` lies to the left of the line from `from` to `to`, or on it to the length tolerance.
 * On a turned outline a corner lies on the line through two others only up to rounding noise.
 */
function liesLeftOfOrOn(from: Point, to: Point, point: Point): boolean {
  return leftTurn(from, to, point) >= -LENGTH_TOLERANCE_MM * distance(from, to)
}

/** Whether `point` is inside the triangle or on one of its sides. */
function liesInOrOnTriangle(point: Point, triangle: readonly Point[]): boolean {
  return triangle.every((corner, index) =>
    liesLeftOfOrOn(corner, triangle[(index + 1) % TRIANGLE_CORNERS] ?? corner, point),
  )
}

/** Whether the ring turns left or goes straight at the corner at `index`. */
function isConvexCornerAt(ring: readonly Point[], index: number): boolean {
  const [before, corner, after] = triangleAt(ring, index)
  return !before || !corner || !after || leftTurn(before, corner, after) >= 0
}

/** Whether the corner at `index` of a counterclockwise ring cuts off a triangle no other corner lies in. */
function isEar(ring: readonly Point[], index: number): boolean {
  const triangle = triangleAt(ring, index)
  const [before, corner, after] = triangle
  if (!before || !corner || !after || liesLeftOfOrOn(before, after, corner)) return false
  return ring.every((point) => triangle.includes(point) || !liesInOrOnTriangle(point, triangle))
}

/**
 * Triangles cut from a counterclockwise ring one ear at a time. Should no ear be found, the rest of
 * the ring is dropped rather than returned whole, as its hull could cover a point outside the ring.
 */
function earClipped(ring: readonly Point[]): Point[][] {
  const remaining = [...ring]
  const triangles: Point[][] = []
  while (remaining.length > TRIANGLE_CORNERS) {
    const ear = remaining.findIndex((_, index) => isEar(remaining, index))
    if (ear < 0) return triangles
    triangles.push(triangleAt(remaining, ear))
    remaining.splice(ear, 1)
  }
  return [...triangles, remaining]
}

/**
 * Convex parts that together make up a simple polygon of either winding, each counterclockwise:
 * the polygon itself when it is convex, else triangles. The polygon must be simple; a ring that
 * walks a wall twice may occur. Corners within `LENGTH_TOLERANCE_MM` of the side between their
 * neighbors are dropped first. A ring with fewer than three corners left gives no part. When ear
 * clipping finds no ear, the parts cover less than the polygon.
 */
export function convexParts(polygon: readonly Point[]): Point[][] {
  const corners = withoutCornersOnSides(polygon, LENGTH_TOLERANCE_MM)
  if (corners.length < TRIANGLE_CORNERS) return []
  const ring = polygonArea(corners) < 0 ? [...corners].reverse() : corners
  const isConvex = ring.every((_, index) => isConvexCornerAt(ring, index))
  return isConvex ? [ring] : earClipped(ring)
}
