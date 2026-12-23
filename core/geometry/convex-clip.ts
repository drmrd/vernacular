import type { Point } from '../model/types'
import { nextOf } from './convex-loop-rules'
import { isDegeneratePolygon } from './polygon'
import { LENGTH_TOLERANCE_MM, snappedPointBetween } from './tolerance'
import { dot, leftPerp, negate, subtract } from './vector'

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

/** The other side of the half-plane's boundary. */
export function reversed({ normal, offset }: HalfPlane): HalfPlane {
  return { normal: negate(normal), offset: -offset }
}

/** The signed distance, in millimeters, of the point inside the half-plane; negative is outside. */
export function signedDistance(point: Point, halfPlane: HalfPlane): number {
  const normalLength = Math.hypot(halfPlane.normal.x, halfPlane.normal.y)
  return (dot(point, halfPlane.normal) - halfPlane.offset) / normalLength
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
  return snappedPointBetween(from.point, to.point, from.distance / (from.distance - to.distance))
}

/**
 * Clips a convex polygon to a half-plane, in one pass over its edges. A corner within the length
 * tolerance of the boundary counts as on it, so it makes no new corner. The winding is kept, and
 * each corner of the polygon that stays comes back as the same object. A result with fewer than
 * three corners, or a degenerate one, comes back as `[]`.
 */
export function clipConvexPolygon(polygon: readonly Point[], halfPlane: HalfPlane): Point[] {
  const corners = polygon.map((point) => ({ point, distance: signedDistance(point, halfPlane) }))
  const clipped: Point[] = []
  for (const [index, corner] of corners.entries()) {
    const next = corners[(index + 1) % corners.length] ?? corner
    if (!isOutside(corner)) clipped.push(corner.point)
    if (crosses(corner, next)) clipped.push(crossing(corner, next))
  }
  return isDegeneratePolygon(clipped) ? [] : clipped
}

/** The half-planes that bound a convex loop wound counterclockwise, each facing the inside. */
export function insideHalfPlanes(loop: readonly Point[]): HalfPlane[] {
  return loop.map((corner, index) => halfPlaneLeftOf(corner, nextOf(loop, index, corner)))
}

/** The convex polygon clipped to every half-plane in turn. */
export function clipToHalfPlanes(
  polygon: readonly Point[],
  halfPlanes: readonly HalfPlane[],
): Point[] {
  return halfPlanes.reduce<Point[]>(
    (region, halfPlane) => clipConvexPolygon(region, halfPlane),
    [...polygon],
  )
}
