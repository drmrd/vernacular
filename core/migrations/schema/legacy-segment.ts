// Frozen copy, as of commit 8d922cf2, of the core/geometry/segment.ts helpers the old wall graph
// called. A migration must give the same answer forever, so do not update it with the original.
import { LEGACY_PARALLEL_CROSS_LIMIT } from '../../geometry/tolerance'
import type { Point } from '../../model/types'

/** Intersection point of two closed segments, or null when they are parallel or disjoint. */
// eslint-disable-next-line max-params -- four-point parametric form is the conventional mathematical signature for segment-segment intersection
export function segmentIntersection(a1: Point, a2: Point, b1: Point, b2: Point): Point | null {
  const dax = a2.x - a1.x
  const day = a2.y - a1.y
  const dbx = b2.x - b1.x
  const dby = b2.y - b1.y

  const denominator = dax * dby - day * dbx
  if (Math.abs(denominator) < LEGACY_PARALLEL_CROSS_LIMIT) return null

  const dabx = b1.x - a1.x
  const daby = b1.y - a1.y

  const t = (dabx * dby - daby * dbx) / denominator
  const u = (dabx * day - daby * dax) / denominator

  if (t < 0 || t > 1 || u < 0 || u > 1) return null

  return { x: a1.x + t * dax, y: a1.y + t * day }
}

/**
 * True when p lies within tolerance of the closed segment [a, b]. A zero-length segment gives
 * false: its projection is NaN. The old graph answered the same, because it only asked about
 * vertices farther than the merge distance from both ends.
 */
// eslint-disable-next-line max-params -- point plus two segment endpoints plus tolerance is the conventional signature for a point-on-segment test
export function pointOnSegment(p: Point, a: Point, b: Point, tolerance: number): boolean {
  const dx = b.x - a.x
  const dy = b.y - a.y

  const projection = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)
  const t = Math.max(0, Math.min(1, projection))

  const closestX = a.x + t * dx
  const closestY = a.y + t * dy

  return Math.hypot(p.x - closestX, p.y - closestY) <= tolerance
}
