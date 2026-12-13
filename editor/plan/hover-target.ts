import { elementKey, type ElementRef, type Point } from '../../core'
import { DEFAULT_HIT_TOLERANCE_MM } from './hit-test'
import { planHitTest, type PlanSelectables } from './plan-hit-test'

/**
 * The element a Select-mode hover should highlight, or null for no highlight.
 * Delegates the pick to `planHitTest`, then suppresses the highlight when the hovered
 * element is already selected so hover never doubles up on an existing selection.
 */
export function hoverTarget(
  selectables: PlanSelectables,
  point: Point,
  selectedKeys: ReadonlySet<string>,
): ElementRef | null {
  const pick = planHitTest(selectables, point, DEFAULT_HIT_TOLERANCE_MM)
  if (pick === null || selectedKeys.has(elementKey(pick))) {
    return null
  }
  return pick
}
