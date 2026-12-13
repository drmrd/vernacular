import { elementKey, parseElementKey, type ElementRef } from '../../core'
import type { Bounds } from './fit'
import { elementsCrossingRect, elementsInRect } from './marquee'
import type { PlanSelectables } from './plan-hit-test'
import type { MarqueeMode, SelectOperation } from './select-gesture'

export interface MarqueeResolution {
  rect: Bounds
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

function keptElements(keys: Iterable<string>): ElementRef[] {
  return [...keys].flatMap((key) => parseElementKey(key) ?? [])
}

function fold(
  current: ReadonlySet<string>,
  hits: readonly ElementRef[],
  operation: SelectOperation,
): ElementRef[] {
  if (operation === 'replace') return [...hits]
  const hitKeys = hits.map(elementKey)
  if (operation === 'add') return keptElements(new Set([...current, ...hitKeys]))
  const removed = new Set(hitKeys)
  return keptElements([...current].filter((key) => !removed.has(key)))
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
  current: ReadonlySet<string>,
  marquee: MarqueeResolution,
): ElementRef[] {
  return fold(current, elementsForMode(selectables, marquee), marquee.operation)
}
