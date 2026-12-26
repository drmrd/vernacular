import { useState } from 'react'
import { sameElement, type ElementRef, type SceneGraph } from '../../core'
import { isSameElementAfterChange } from './same-element-after-change'

/**
 * The React key for the inspector of the selected element. It stays the same when only the id of a
 * room changes, as it does when the room's record comes or goes, so that the fields of the room
 * keep the focus. It is a count and not the key of an element, because a room could later take an
 * id that the inspector of another room still holds.
 */
export function useInspectorKey(element: ElementRef, graph: SceneGraph): number {
  const [seen, setSeen] = useState({ element, graph, key: 0 })
  if (sameElement(seen.element, element) && seen.graph === graph) return seen.key
  const isSameSelection = isSameElementAfterChange(seen, { element, graph })
  const key = isSameSelection ? seen.key : seen.key + 1
  setSeen({ element, graph, key })
  return key
}
