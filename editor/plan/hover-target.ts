import { elementKey, type ElementRef } from '../../core'
import type { PlanSelectables } from './plan-hit-test'
import { planClickTarget, type PlanPick } from './plan-click-target'

/**
 * The element a Select-mode hover should highlight, or null for no highlight.
 * Delegates the pick to `planClickTarget`, then suppresses the highlight when the hovered
 * element is already selected so hover never doubles up on an existing selection.
 */
export function hoverTarget(
  selectables: PlanSelectables,
  pick: PlanPick,
  selectedKeys: ReadonlySet<string>,
): ElementRef | null {
  const hit = planClickTarget(selectables, pick.world, pick.catchMm)
  if (hit === null || selectedKeys.has(elementKey(hit))) {
    return null
  }
  return hit
}
