// editor/elements/use-selected-element.ts
import type { SceneGraph } from '../../core'
import { useSelectedElements } from '../../bridge'
import { useElementKinds } from '../plan/element-kinds-context'
import { singleSelectedElement, type SelectedElement } from './selected-element'

/** The one selected element with its kind and nodes in the live scene, or null. */
export function useSelectedElement(graph: SceneGraph): SelectedElement | null {
  const selectedElements = useSelectedElements()
  const kinds = useElementKinds()
  return singleSelectedElement(selectedElements, graph, kinds)
}
