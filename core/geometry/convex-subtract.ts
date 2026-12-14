import type { Point } from '../model/types'
import type { HalfPlane } from './convex-clip'
import { clipConvexPolygon, halfPlaneLeftOf } from './convex-clip'
import { isDegeneratePolygon, polygonArea } from './polygon'
import { pointsCoincide } from './tolerance'

function reversed(halfPlane: HalfPlane): HalfPlane {
  return {
    normal: { x: -halfPlane.normal.x, y: -halfPlane.normal.y },
    offset: -halfPlane.offset,
  }
}

function insideHalfPlanes(hole: readonly Point[]): HalfPlane[] {
  return hole.map((corner, index) =>
    halfPlaneLeftOf(corner, hole[(index + 1) % hole.length] ?? corner),
  )
}

function withoutRepeatedCorners(ring: readonly Point[]): Point[] {
  const corners = ring.filter((corner, index) => {
    const previous = ring[index - 1]
    return previous === undefined || !pointsCoincide(previous, corner)
  })
  const first = corners[0]
  const last = corners[corners.length - 1]
  if (
    first !== undefined &&
    last !== undefined &&
    corners.length > 1 &&
    pointsCoincide(first, last)
  )
    corners.pop()
  return corners
}

/**
 * The convex pieces of `polygon` that lie outside `hole`, both cleaned of repeated corners first.
 * The polygon is convex and counterclockwise; the hole is convex and may wind either way.
 * Empty when the polygon is degenerate or the hole covers it; the cleaned polygon, whole, when
 * the hole is degenerate, disjoint from it, or only touches it.
 */
export function subtractConvexPolygon(
  polygon: readonly Point[],
  hole: readonly Point[],
): Point[][] {
  const outer = withoutRepeatedCorners(polygon)
  if (isDegeneratePolygon(outer)) return []
  const cleanedHole = withoutRepeatedCorners(hole)
  if (isDegeneratePolygon(cleanedHole)) return [outer]
  const counterclockwiseHole =
    polygonArea(cleanedHole) < 0 ? [...cleanedHole].reverse() : cleanedHole
  const pieces: Point[][] = []
  let overlap = outer
  for (const halfPlane of insideHalfPlanes(counterclockwiseHole)) {
    const outside = clipConvexPolygon(overlap, reversed(halfPlane))
    if (outside.length > 0) pieces.push(outside)
    overlap = clipConvexPolygon(overlap, halfPlane)
  }
  return overlap.length === 0 ? [outer] : pieces
}
