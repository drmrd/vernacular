// editor/elements/same-element-after-change.ts
import { roomAfterChange, sameElement, type ElementRef, type SceneGraph } from '../../core'

export interface ElementInGraph {
  readonly element: ElementRef
  readonly graph: SceneGraph
}

/** Whether both name one element, also when a room got another id between the two graphs. */
export function isSameElementAfterChange(before: ElementInGraph, after: ElementInGraph): boolean {
  if (sameElement(before.element, after.element)) return true
  const followed = roomAfterChange(before.graph, after.graph, before.element)
  return followed !== undefined && sameElement(followed, after.element)
}
