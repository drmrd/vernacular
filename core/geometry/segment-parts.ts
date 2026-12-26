import type { Point } from '../model/types'
import { type HalfPlane, signedDistance } from './convex-clip'
import { distance } from './point'
import { LENGTH_TOLERANCE_MM, snappedPointBetween, snapToDerivedGrid } from './tolerance'

export interface Segment {
  from: Point
  to: Point
}

/** Whether both ends of the segment are on the line that bounds the half plane. */
export function liesOn({ from, to }: Segment, line: HalfPlane): boolean {
  return [from, to].every((point) => Math.abs(signedDistance(point, line)) <= LENGTH_TOLERANCE_MM)
}

/** A part of a segment, as fractions of its length from its start. */
export interface SegmentSpan {
  from: number
  to: number
}

/**
 * The spans of the segment outside the hidden spans. A span within the tolerance, measured on the
 * derived grid the cut ends snap to, is ignored: a corner that grazes the line does not cut it.
 */
export function spansOutside(
  { from, to }: Segment,
  hiddenSpans: readonly SegmentSpan[],
): SegmentSpan[] {
  const length = distance(from, to)
  const longerThanTolerance = (span: SegmentSpan): boolean =>
    snapToDerivedGrid((span.to - span.from) * length) > LENGTH_TOLERANCE_MM
  const hidden = hiddenSpans
    .filter(longerThanTolerance)
    .sort((first, second) => first.from - second.from)
  const spans: SegmentSpan[] = []
  let start = 0
  for (const span of hidden) {
    spans.push({ from: start, to: span.from })
    start = Math.max(start, span.to)
  }
  spans.push({ from: start, to: 1 })
  return spans.filter(longerThanTolerance)
}

/** The cut end at the fraction; the segment's own ends stay as they are, not snapped to the grid. */
function pointAt({ from, to }: Segment, fraction: number): Point {
  if (fraction === 0) return from
  if (fraction === 1) return to
  return snappedPointBetween(from, to, fraction)
}

/** The parts of the segment outside the hidden spans, in order from its start. */
export function segmentPartsOutside(
  segment: Segment,
  hiddenSpans: readonly SegmentSpan[],
): Segment[] {
  return spansOutside(segment, hiddenSpans).map((span) => ({
    from: pointAt(segment, span.from),
    to: pointAt(segment, span.to),
  }))
}
