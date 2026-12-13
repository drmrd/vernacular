import type { Point } from '../model/types'
import type { PlanBounds } from './plan-bounds'
import { pointInPolygon } from './polygon'
import { distanceToSegment } from './segment'

/** 0 inside the polygon, otherwise `null`. */
export function hitInsidePolygon(point: Point, polygon: readonly Point[]): number | null {
  return pointInPolygon(point, polygon) ? 0 : null
}

/** 0 inside; the distance to the nearest edge when it is within `tolerance`; otherwise `null`. */
export function hitNearPolygon(
  point: Point,
  polygon: readonly Point[],
  tolerance: number,
): number | null {
  if (pointInPolygon(point, polygon)) {
    return 0
  }
  const edges = polygon.map((vertex, index): readonly [Point, Point] => [
    vertex,
    polygon[(index + 1) % polygon.length] ?? vertex,
  ])
  return hitNearSegments(point, edges, tolerance)
}

/** The distance to the nearest segment when it is within `tolerance`; otherwise `null`. */
export function hitNearSegments(
  point: Point,
  segments: readonly (readonly [Point, Point])[],
  tolerance: number,
): number | null {
  const nearest = Math.min(...segments.map(([start, end]) => distanceToSegment(point, start, end)))
  return nearest <= tolerance ? nearest : null
}

/**
 * Liang-Barsky clip: true when segment `a`-`b` shares any point with `rect`,
 * including a single touch on its edge. A zero-length segment reduces to a
 * point-in-rect test.
 */
export function segmentCrossesBounds(a: Point, b: Point, rect: PlanBounds): boolean {
  const delta = { x: b.x - a.x, y: b.y - a.y }
  const edges: { numerator: number; direction: number }[] = [
    { numerator: a.x - rect.min.x, direction: -delta.x },
    { numerator: rect.max.x - a.x, direction: delta.x },
    { numerator: a.y - rect.min.y, direction: -delta.y },
    { numerator: rect.max.y - a.y, direction: delta.y },
  ]
  let enter = 0
  let exit = 1
  for (const { numerator, direction } of edges) {
    if (direction === 0) {
      if (numerator < 0) return false
      continue
    }
    const t = numerator / direction
    if (direction < 0) enter = Math.max(enter, t)
    else exit = Math.min(exit, t)
  }
  return enter <= exit
}

function boundsCorners(rect: PlanBounds): Point[] {
  return [
    { x: rect.min.x, y: rect.min.y },
    { x: rect.max.x, y: rect.min.y },
    { x: rect.max.x, y: rect.max.y },
    { x: rect.min.x, y: rect.max.y },
  ]
}

function polygonEdgeCrossesBounds(polygon: readonly Point[], rect: PlanBounds): boolean {
  return polygon.some((vertex, index) => {
    const next = polygon[(index + 1) % polygon.length]
    return next !== undefined && segmentCrossesBounds(vertex, next, rect)
  })
}

/**
 * True when `polygon` shares any area with `rect`: an edge crosses it, or the
 * rectangle lies entirely within the polygon (no edge crosses, but a corner is
 * enclosed).
 */
export function polygonCrossesBounds(polygon: readonly Point[], rect: PlanBounds): boolean {
  return (
    polygonEdgeCrossesBounds(polygon, rect) ||
    boundsCorners(rect).some((corner) => pointInPolygon(corner, polygon))
  )
}

/**
 * True when `rect` lies wholly inside `polygon`. When no edge meets the
 * rectangle it is wholly inside or wholly outside, so one corner decides.
 */
export function boundsInsidePolygon(rect: PlanBounds, polygon: readonly Point[]): boolean {
  return !polygonEdgeCrossesBounds(polygon, rect) && pointInPolygon(rect.min, polygon)
}
