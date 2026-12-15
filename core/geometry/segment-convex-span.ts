import type { Point } from '../model/types'
import { halfPlaneLeftOf, signedDistance } from './convex-clip'
import { convexHull } from './convex-hull'
import { nextOf } from './convex-loop-rules'
import { LENGTH_TOLERANCE_MM } from './tolerance'

/** A part of a segment, as fractions of its length from its start. */
export interface SegmentSpan {
  from: number
  to: number
}

/** A span of a segment in a convex region, and whether the segment lies on a side of the region. */
export interface ConvexRegionSpan extends SegmentSpan {
  onSide: boolean
}

/** The span of the segment that lies in the convex region, inside it or on one of its sides. */
export function spanInside(
  from: Point,
  to: Point,
  region: readonly Point[],
): ConvexRegionSpan | undefined {
  const hull = convexHull(region)
  const span = { from: 0, to: 1, onSide: false }
  for (const [index, corner] of hull.entries()) {
    const side = halfPlaneLeftOf(corner, nextOf(hull, index, corner))
    const atFrom = signedDistance(from, side)
    const atTo = signedDistance(to, side)
    if (Math.max(Math.abs(atFrom), Math.abs(atTo)) <= LENGTH_TOLERANCE_MM) {
      span.onSide = true
      continue
    }
    if (Math.max(atFrom, atTo) <= LENGTH_TOLERANCE_MM) return undefined
    if (atFrom < 0) span.from = Math.max(span.from, atFrom / (atFrom - atTo))
    if (atTo < 0) span.to = Math.min(span.to, atFrom / (atFrom - atTo))
  }
  return span.from < span.to ? span : undefined
}
