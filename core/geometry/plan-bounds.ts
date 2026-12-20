import type { Point } from '../model/types'

/** Axis-aligned world-space bounds in millimeters. */
export interface PlanBounds {
  readonly min: Point
  readonly max: Point
}

export function planBoundsOf(points: readonly Point[]): PlanBounds | null {
  const [first, ...rest] = points
  if (first === undefined) {
    return null
  }
  let minX = first.x
  let minY = first.y
  let maxX = first.x
  let maxY = first.y
  for (const point of rest) {
    minX = Math.min(minX, point.x)
    minY = Math.min(minY, point.y)
    maxX = Math.max(maxX, point.x)
    maxY = Math.max(maxY, point.y)
  }
  return { min: { x: minX, y: minY }, max: { x: maxX, y: maxY } }
}

/**
 * The single non-null result `planBoundsOf` returns for any non-empty point
 * set, for callers spanning a fixed-size footprint whose corner count is known
 * up front and can never be empty.
 */
export function requiredPlanBounds(points: readonly Point[]): PlanBounds {
  const bounds = planBoundsOf(points)
  if (bounds === null) {
    throw new Error('cannot compute bounds of an empty point set')
  }
  return bounds
}

/** The box around every box, or null for an empty list. */
export function unionOfPlanBounds(all: readonly PlanBounds[]): PlanBounds | null {
  return planBoundsOf(all.flatMap((bounds) => [bounds.min, bounds.max]))
}

/** Grows `bounds` outward by `margin` on every side. */
export function expandBounds(bounds: PlanBounds, margin: number): PlanBounds {
  return {
    min: { x: bounds.min.x - margin, y: bounds.min.y - margin },
    max: { x: bounds.max.x + margin, y: bounds.max.y + margin },
  }
}

/** True when `inner` lies inside `outer`, edges included. */
export function planBoundsContain(outer: PlanBounds, inner: PlanBounds): boolean {
  return (
    inner.min.x >= outer.min.x &&
    inner.min.y >= outer.min.y &&
    inner.max.x <= outer.max.x &&
    inner.max.y <= outer.max.y
  )
}

/** True when the two boxes share a point, edges included. */
export function planBoundsOverlap(a: PlanBounds, b: PlanBounds): boolean {
  return a.min.x <= b.max.x && b.min.x <= a.max.x && a.min.y <= b.max.y && b.min.y <= a.max.y
}
