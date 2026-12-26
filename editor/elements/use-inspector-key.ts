import { useState } from 'react'
import { elementKey, roomAfterChange, sameElement } from '../../core'
import type { ElementRef, SceneGraph } from '../../core'

function isSameRoom(
  seen: { readonly element: ElementRef; readonly graph: SceneGraph },
  element: ElementRef,
  graph: SceneGraph,
): boolean {
  const seenRoomNow = roomAfterChange(seen.graph, graph, seen.element)
  return seenRoomNow !== undefined && sameElement(seenRoomNow, element)
}

/**
 * The React key for the inspector of the selected element. It stays the same when only the id of a
 * room changes, as it does when the room's record comes or goes, so that the fields of the room
 * keep the focus.
 */
export function useInspectorKey(element: ElementRef, graph: SceneGraph): string {
  const [seen, setSeen] = useState({ element, graph, key: elementKey(element) })
  const isSameId = sameElement(seen.element, element)
  if (isSameId && seen.graph === graph) return seen.key
  const key = isSameId || isSameRoom(seen, element, graph) ? seen.key : elementKey(element)
  setSeen({ element, graph, key })
  return key
}
