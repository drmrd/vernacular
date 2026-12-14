import type { Point } from '../model/types'
import type { HalfPlane } from './convex-clip'
import { clipConvexPolygon, halfPlaneLeftOf } from './convex-clip'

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

/** The convex pieces of `polygon` that lie outside `hole`. Both are convex and counterclockwise. */
export function subtractConvexPolygon(
  polygon: readonly Point[],
  hole: readonly Point[],
): Point[][] {
  if (hole.length === 0) return [[...polygon]]
  const pieces: Point[][] = []
  let overlap = [...polygon]
  for (const halfPlane of insideHalfPlanes(hole)) {
    const outside = clipConvexPolygon(overlap, reversed(halfPlane))
    if (outside.length > 0) pieces.push(outside)
    overlap = clipConvexPolygon(overlap, halfPlane)
  }
  return overlap.length === 0 ? [[...polygon]] : pieces
}
