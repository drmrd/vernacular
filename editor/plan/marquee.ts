import {
  onePerElement,
  planBoundsContain,
  type ElementKind,
  type ElementRef,
  type ElementSceneNode,
  type PlanBounds,
} from '../../core'
import { drawnNodes, type PlanSelectables } from './plan-hit-test'

/** Elements the predicate accepts, skipping hidden nodes, one reference per element key. */
function takenElements(
  selectables: PlanSelectables,
  accepts: (kind: ElementKind, node: ElementSceneNode) => boolean,
): ElementRef[] {
  const taken = selectables.kinds.kinds.flatMap((kind) =>
    drawnNodes(selectables, kind).filter((node) => accepts(kind, node)),
  )
  return onePerElement(taken).map((node) => node.element)
}

/** Window (contained) selection: every element whose bounds lie inside `rect`. */
export function elementsInRect(selectables: PlanSelectables, rect: PlanBounds): ElementRef[] {
  return takenElements(selectables, (kind, node) => planBoundsContain(rect, kind.bounds(node)))
}

/** Crossing selection: every element that shares any part with `rect`. */
export function elementsCrossingRect(selectables: PlanSelectables, rect: PlanBounds): ElementRef[] {
  return takenElements(selectables, (kind, node) => kind.crossesRect(node, rect))
}
