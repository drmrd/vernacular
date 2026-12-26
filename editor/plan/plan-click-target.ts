import { sameElement, type ElementRef, type Point } from '../../core'
import { planHitTest, type PlanSelectables } from './plan-hit-test'

/** Where a pointer is on the plan, and how far around it an element is caught, in millimeters. */
export interface PlanPick {
  readonly world: Point
  readonly catchMm: number
}

/** The element that a click at a world point selects, or null when it selects none. */
export type ClickTargetAt = (world: Point) => ElementRef | null

/**
 * The element a bare click selects: the hit of the highest kind priority, so a piece of
 * furniture sits over a wall and a wall over a room, and a loaded underlay sits last. The
 * selectables name the nodes that are not drawn, which a click falls through. Returns null
 * when the point lands on nothing selectable.
 */
export function planClickTarget(
  selectables: PlanSelectables,
  world: Point,
  catchMm: number,
): ElementRef | null {
  return planHitTest(selectables, world, catchMm)
}

/** True when a click at the point selects the element. */
export function isClickTarget(
  clickTargetAt: ClickTargetAt,
  element: ElementRef,
  point: Point,
): boolean {
  const target = clickTargetAt(point)
  return target !== null && sameElement(target, element)
}
