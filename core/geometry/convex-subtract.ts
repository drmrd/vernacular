import type { Point } from '../model/types'
import type { HalfPlane } from './convex-clip'
import { clipConvexPolygon, halfPlaneLeftOf } from './convex-clip'
import { polygonArea, polygonPerimeter } from './polygon'
import { isDegenerateFace, pointsCoincide } from './tolerance'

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

const MIN_CORNERS = 3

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

function hasNoArea(ring: readonly Point[]): boolean {
  return (
    ring.length < MIN_CORNERS ||
    isDegenerateFace(Math.abs(polygonArea(ring)), polygonPerimeter(ring))
  )
}

/**
 * The convex pieces of `polygon` that lie outside `hole`. The polygon is convex and
 * counterclockwise; the hole is convex and may wind either way or repeat corners.
 */
export function subtractConvexPolygon(
  polygon: readonly Point[],
  hole: readonly Point[],
): Point[][] {
  const outer = withoutRepeatedCorners(polygon)
  if (hasNoArea(outer)) return []
  const cleanedHole = withoutRepeatedCorners(hole)
  if (hasNoArea(cleanedHole)) return [outer]
  const counterclockwiseHole = polygonArea(cleanedHole) < 0 ? cleanedHole.reverse() : cleanedHole
  const pieces: Point[][] = []
  let overlap = outer
  for (const halfPlane of insideHalfPlanes(counterclockwiseHole)) {
    const outside = clipConvexPolygon(overlap, reversed(halfPlane))
    if (outside.length > 0) pieces.push(outside)
    overlap = clipConvexPolygon(overlap, halfPlane)
  }
  return overlap.length === 0 ? [outer] : pieces
}
