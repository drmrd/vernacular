import type { Point } from '../model/types'
import { ANGLE_TOLERANCE_RAD, areParallel, DEGENERATE_SQUARED_LENGTH_MM2 } from './tolerance'

/**
 * Intersection point of the two closed segments [a1, a2] and [b1, b2], or null
 * when they are parallel, collinear, or disjoint. Uses the standard parametric
 * line-segment intersection: the cross-product denominator gives the parameters
 * t and u, and a point is returned only when both lie within [0, 1].
 */
// eslint-disable-next-line max-params -- four-point parametric form is the conventional mathematical signature for segment-segment intersection
export function segmentIntersection(a1: Point, a2: Point, b1: Point, b2: Point): Point | null {
  const dax = a2.x - a1.x
  const day = a2.y - a1.y
  const dbx = b2.x - b1.x
  const dby = b2.y - b1.y

  if (areParallel(a1, a2, b1, b2)) return null
  const denominator = dax * dby - day * dbx

  // Vector from the start of segment a to the start of segment b.
  const dabx = b1.x - a1.x
  const daby = b1.y - a1.y

  const t = (dabx * dby - daby * dbx) / denominator
  const u = (dabx * day - daby * dax) / denominator

  if (t < 0 || t > 1 || u < 0 || u > 1) return null

  return { x: a1.x + t * dax, y: a1.y + t * day }
}

/**
 * Intersection point of the two infinite lines through `pointA` with direction
 * `dirA` and through `pointB` with direction `dirB`, or null when the directions
 * are parallel (so the lines are parallel or collinear) or either direction has
 * no length. Lines have no length to scale a tolerance by, so parallel means the
 * directions differ by at most the angle tolerance (spec section 5.1). Unlike
 * {@link segmentIntersection} this does not clamp to a segment: the miter builder
 * needs the crossing of two offset face lines, which can lie beyond either wall's
 * span.
 */
// eslint-disable-next-line max-params -- two point/direction pairs is the conventional line-line form
export function lineIntersection(
  pointA: Point,
  dirA: Point,
  pointB: Point,
  dirB: Point,
): Point | null {
  const denominator = dirA.x * dirB.y - dirA.y * dirB.x
  const lengthProduct = Math.hypot(dirA.x, dirA.y) * Math.hypot(dirB.x, dirB.y)
  if (Math.abs(denominator) <= ANGLE_TOLERANCE_RAD * lengthProduct) return null

  const t = ((pointB.x - pointA.x) * dirB.y - (pointB.y - pointA.y) * dirB.x) / denominator
  return { x: pointA.x + t * dirA.x, y: pointA.y + t * dirA.y }
}

/**
 * True when p lies on the closed segment [a, b] within tolerance world units,
 * including the interior. A zero-length segment (a == b) is compared against the
 * single point directly.
 */
// eslint-disable-next-line max-params -- point plus two segment endpoints plus tolerance is the conventional signature for a point-on-segment test
export function pointOnSegment(p: Point, a: Point, b: Point, tolerance: number): boolean {
  return distanceToSegment(p, a, b) <= tolerance
}

/** The point of the segment [start, end] nearest `point`; `start` for a degenerate segment. */
export function nearestPointOnSegment(point: Point, start: Point, end: Point): Point {
  const dx = end.x - start.x
  const dy = end.y - start.y
  const lengthSquared = dx * dx + dy * dy
  if (lengthSquared < DEGENERATE_SQUARED_LENGTH_MM2) {
    return { x: start.x, y: start.y }
  }
  const t = ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared
  const clamped = Math.max(0, Math.min(1, t))
  return { x: start.x + clamped * dx, y: start.y + clamped * dy }
}

/** The distance from `point` to the nearest point of the segment [start, end]. */
export function distanceToSegment(point: Point, start: Point, end: Point): number {
  const nearest = nearestPointOnSegment(point, start, end)
  return Math.hypot(point.x - nearest.x, point.y - nearest.y)
}
