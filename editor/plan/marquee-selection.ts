import { elementKey, type ElementRef, type PlanBounds } from '../../core'
import { elementsCrossingRect, elementsInRect } from './marquee'
import type { PlanSelectables } from './plan-hit-test'
import type { MarqueeMode, SelectOperation } from './select-gesture'

export interface MarqueeResolution {
  rect: PlanBounds
  mode: MarqueeMode
  operation: SelectOperation
}

function elementsForMode(
  selectables: PlanSelectables,
  marquee: Pick<MarqueeResolution, 'rect' | 'mode'>,
): ElementRef[] {
  return marquee.mode === 'crossing'
    ? elementsCrossingRect(selectables, marquee.rect)
    : elementsInRect(selectables, marquee.rect)
}

function uniqueByKey(elements: readonly ElementRef[]): ElementRef[] {
  return [...new Map(elements.map((element) => [elementKey(element), element])).values()]
}

function fold(
  current: readonly ElementRef[],
  hits: readonly ElementRef[],
  operation: SelectOperation,
): ElementRef[] {
  if (operation === 'replace') return [...hits]
  if (operation === 'add') return uniqueByKey([...current, ...hits])
  const removed = new Set(hits.map(elementKey))
  return current.filter((element) => !removed.has(elementKey(element)))
}

/**
 * The next selection after a marquee release: the elements the rectangle picks
 * under its `mode`, folded into `current` by its `operation`. The operation is
 * locked in at the pending-to-marquee transition, from the modifiers held on the
 * sample that triggers it: Shift alone replaces the set, Alt alone subtracts,
 * and Shift+Alt together add. Modifiers held at release play no part. A node
 * the selectables name as hidden is not picked, matching what is drawn.
 */
export function resolveMarqueeSelection(
  selectables: PlanSelectables,
  current: readonly ElementRef[],
  marquee: MarqueeResolution,
): ElementRef[] {
  return fold(current, elementsForMode(selectables, marquee), marquee.operation)
}
