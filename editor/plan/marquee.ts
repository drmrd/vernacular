import { elementKey, planBoundsContain, type ElementRef, type PlanBounds } from '../../core'
import type { ElementKind, ElementSceneNode } from '../../core'
import type { PlanSelectables } from './plan-hit-test'

function takenElements(
  selectables: PlanSelectables,
  accepts: (kind: ElementKind, node: ElementSceneNode) => boolean,
): ElementRef[] {
  const { graph, kinds, hiddenNodeIds } = selectables
  const taken = kinds.kinds.flatMap((kind) =>
    (graph.elements[kind.id] ?? [])
      .filter((node) => !hiddenNodeIds?.has(node.id) && accepts(kind, node))
      .map((node) => node.element),
  )
  return [...new Map(taken.map((element) => [elementKey(element), element])).values()]
}

/** Window (contained) selection: every element whose bounds lie inside `rect`. */
export function elementsInRect(selectables: PlanSelectables, rect: PlanBounds): ElementRef[] {
  return takenElements(selectables, (kind, node) => planBoundsContain(rect, kind.bounds(node)))
}

/** Crossing selection: every element that shares any part with `rect`. */
export function elementsCrossingRect(selectables: PlanSelectables, rect: PlanBounds): ElementRef[] {
  return takenElements(selectables, (kind, node) => kind.crossesRect(node, rect))
}
