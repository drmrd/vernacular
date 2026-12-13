import { elementKey, type ElementRef, type Point } from '../../core'
import type { PlanSelectables } from './plan-hit-test'
import { planClickTarget } from './plan-click-target'

/**
 * The element a Select-mode hover should highlight, or null for no highlight.
 * Delegates the pick to `planClickTarget`, then suppresses the highlight when the hovered
 * element is already selected so hover never doubles up on an existing selection.
 */
export function hoverTarget(
  selectables: PlanSelectables,
  point: Point,
  selectedKeys: ReadonlySet<string>,
): ElementRef | null {
  const pick = planClickTarget(selectables, point)
  if (pick === null || selectedKeys.has(elementKey(pick))) {
    return null
  }
  return pick
}
