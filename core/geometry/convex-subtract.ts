import type { Point } from '../model/types'
import type { HalfPlane } from './convex-clip'
import { clipConvexPolygon, halfPlaneLeftOf } from './convex-clip'
import { convexHull } from './convex-hull'
import { isDegeneratePolygon } from './polygon'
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
 * The convex pieces of `polygon` that lie outside `hole`, the polygon cleaned of repeated corners first
 * and the hole replaced by its convex hull.
 * The polygon is convex and counterclockwise; the hole may wind either way or have stray corners.
 * Empty when the polygon is degenerate or the hole covers it; the cleaned polygon, whole, when
 * the hole is degenerate, disjoint from it, or only touches it.
 */
export function subtractConvexPolygon(
  polygon: readonly Point[],
  hole: readonly Point[],
): Point[][] {
  const outer = withoutRepeatedCorners(polygon)
  if (isDegeneratePolygon(outer)) return []
  const counterclockwiseHole = convexHull(hole)
  if (isDegeneratePolygon(counterclockwiseHole)) return [outer]
  const pieces: Point[][] = []
  let overlap = outer
  for (const halfPlane of insideHalfPlanes(counterclockwiseHole)) {
    const outside = clipConvexPolygon(overlap, reversed(halfPlane))
    if (outside.length > 0) pieces.push(outside)
    overlap = clipConvexPolygon(overlap, halfPlane)
  }
  return overlap.length === 0 ? [outer] : pieces
}

/** The convex pieces of `polygon` left after every hole is subtracted in turn. */
export function subtractConvexPolygons(
  polygon: readonly Point[],
  holes: readonly (readonly Point[])[],
): Point[][] {
  return holes.reduce<Point[][]>(
    (remaining, hole) => remaining.flatMap((piece) => subtractConvexPolygon(piece, hole)),
    [[...polygon]],
  )
}
