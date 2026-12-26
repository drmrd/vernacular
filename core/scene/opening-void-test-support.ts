import { distance } from '../geometry/point'
import type { Point } from '../model/types'
import type { Contour, ContourSegment } from './contour'

/** An even count, so that the crown of an arc with level ends is one of its samples. */
const SAMPLES_PER_ARC = 64
const FULL_TURN = Math.PI * 2

type ArcSegment = Extract<ContourSegment, { kind: 'arc' }>

/** The points along one arc after `from`, the last of them its end. */
function arcPoints(from: Point, arc: ArcSegment): Point[] {
  const angleOf = (point: Point) => Math.atan2(point.y - arc.center.y, point.x - arc.center.x)
  const turned = arc.clockwise ? angleOf(from) - angleOf(arc.to) : angleOf(arc.to) - angleOf(from)
  const sweep = ((turned % FULL_TURN) + FULL_TURN) % FULL_TURN
  const step = ((arc.clockwise ? -1 : 1) * sweep) / SAMPLES_PER_ARC
  const radius = distance(arc.center, from)
  return Array.from({ length: SAMPLES_PER_ARC }, (_, index) => {
    const angle = angleOf(from) + step * (index + 1)
    return {
      x: arc.center.x + radius * Math.cos(angle),
      y: arc.center.y + radius * Math.sin(angle),
    }
  })
}

/** The contour as a polyline, with every arc sampled along the way it sweeps. */
export function contourPoints(contour: Contour): Point[] {
  const points = [contour.start]
  let from = contour.start
  for (const segment of contour.segments) {
    points.push(...(segment.kind === 'arc' ? arcPoints(from, segment) : [segment.to]))
    from = segment.to
  }
  return points
}

/** The length of every straight segment of the contour, in order. */
export function lineLengths(contour: Contour): number[] {
  return contour.segments.flatMap((segment, index) => {
    const from = contour.segments[index - 1]?.to ?? contour.start
    return segment.kind === 'line' ? [distance(from, segment.to)] : []
  })
}

/** Which side of the line through `a` and `b` the point is on: -1, 0, or 1. */
function sideOf(a: Point, b: Point, point: Point): number {
  return Math.sign((b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x))
}

/** Whether two stretches of the polyline pass through each other; touching does not count. */
export function crossesItself(points: readonly Point[]): boolean {
  const stretches = points.slice(1).map((to, index) => [points[index] as Point, to] as const)
  return stretches.some(([a, b], index) =>
    stretches
      .slice(index + 1)
      .some(
        ([c, d]) => sideOf(a, b, c) * sideOf(a, b, d) < 0 && sideOf(c, d, a) * sideOf(c, d, b) < 0,
      ),
  )
}

/** The lowest, highest, leftmost, and rightmost the points reach. */
export function reachOf(points: readonly Point[]) {
  const xs = points.map((point) => point.x)
  const ys = points.map((point) => point.y)
  return {
    left: Math.min(...xs),
    right: Math.max(...xs),
    bottom: Math.min(...ys),
    top: Math.max(...ys),
  }
}
