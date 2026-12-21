import type { Point } from '../model/types'

/** Euclidean distance between two points, in millimeters. */
export function distance(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y)
}

/** The point halfway between `a` and `b`, in millimeters. */
export function midpoint(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}

/** The point `fraction` of the way from `from` to `to`, unsnapped; 0 is `from` and 1 is `to`. */
export function pointBetween(from: Point, to: Point, fraction: number): Point {
  return {
    x: from.x + (to.x - from.x) * fraction,
    y: from.y + (to.y - from.y) * fraction,
  }
}

/** `point` shifted by `delta` (component-wise addition), in millimeters. */
export function translatePoint(point: Point, delta: Point): Point {
  return { x: point.x + delta.x, y: point.y + delta.y }
}

/** `point` rotated about `pivot` by `radians` (positive is counter-clockwise in plan space). */
export function rotatePoint(point: Point, pivot: Point, radians: number): Point {
  const cos = Math.cos(radians)
  const sin = Math.sin(radians)
  const dx = point.x - pivot.x
  const dy = point.y - pivot.y
  return {
    x: pivot.x + (dx * cos - dy * sin),
    y: pivot.y + (dx * sin + dy * cos),
  }
}

/** The point with no negative zero, which turning a shape back into the plan can leave. */
export function withoutNegativeZero({ x, y }: Point): Point {
  return { x: x + 0, y: y + 0 }
}
