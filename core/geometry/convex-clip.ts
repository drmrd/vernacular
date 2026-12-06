import type { Point } from '../model/types'
import { polygonArea, polygonPerimeter } from './polygon'
import { isDegenerateFace, LENGTH_TOLERANCE_MM, snapToDerivedGrid } from './tolerance'
import { dot, leftPerp, subtract } from './vector'

const MINIMUM_CORNERS = 3

/** The plan points where `dot(point, normal) >= offset`. The normal need not be a unit vector. */
export interface HalfPlane {
  normal: Point
  offset: number
}

/** The side to the left of the direction `from -> to`. */
export function halfPlaneLeftOf(from: Point, to: Point): HalfPlane {
  const normal = leftPerp(subtract(to, from))
  return { normal, offset: dot(from, normal) }
}

/** A polygon corner with its signed distance, in millimeters, inside the half-plane. */
interface MeasuredCorner {
  point: Point
  distance: number
}

function isOutside(corner: MeasuredCorner): boolean {
  return corner.distance < -LENGTH_TOLERANCE_MM
}

function isInside(corner: MeasuredCorner): boolean {
  return corner.distance > LENGTH_TOLERANCE_MM
}

function crosses(from: MeasuredCorner, to: MeasuredCorner): boolean {
  return (isInside(from) && isOutside(to)) || (isOutside(from) && isInside(to))
}

function crossing(from: MeasuredCorner, to: MeasuredCorner): Point {
  const fraction = from.distance / (from.distance - to.distance)
  return {
    x: snapToDerivedGrid(from.point.x + (to.point.x - from.point.x) * fraction),
    y: snapToDerivedGrid(from.point.y + (to.point.y - from.point.y) * fraction),
  }
}

/**
 * Clips a convex polygon to a half-plane, in one pass over its edges. A corner within the length
 * tolerance of the boundary counts as on it, so it makes no new corner. The winding is kept. A result with fewer than three
 * corners, or a degenerate one, comes back as `[]`.
 */
export function clipConvexPolygon(polygon: readonly Point[], halfPlane: HalfPlane): Point[] {
  const normalLength = Math.hypot(halfPlane.normal.x, halfPlane.normal.y)
  const corners = polygon.map((point) => ({
    point,
    distance: (dot(point, halfPlane.normal) - halfPlane.offset) / normalLength,
  }))
  const clipped: Point[] = []
  for (const [index, corner] of corners.entries()) {
    const next = corners[(index + 1) % corners.length] ?? corner
    if (!isOutside(corner)) clipped.push(corner.point)
    if (crosses(corner, next)) clipped.push(crossing(corner, next))
  }
  const degenerate =
    clipped.length < MINIMUM_CORNERS ||
    isDegenerateFace(Math.abs(polygonArea(clipped)), polygonPerimeter(clipped))
  return degenerate ? [] : clipped
}
