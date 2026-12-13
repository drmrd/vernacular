import type { ElementRef, Point } from '../../core'
import { DEFAULT_HIT_TOLERANCE_MM } from './hit-test'
import { planHitTest, type PlanSelectables } from './plan-hit-test'

/**
 * The element a bare click selects: the hit of the highest kind priority, so a piece of
 * furniture sits over a wall and a wall over a room, and a loaded underlay sits last. The
 * selectables name the nodes that are not drawn, which a click falls through. Returns null
 * when the point lands on nothing selectable.
 */
export function planClickTarget(selectables: PlanSelectables, world: Point): ElementRef | null {
  return planHitTest(selectables, world, DEFAULT_HIT_TOLERANCE_MM)
}
