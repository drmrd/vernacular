import type { ElementRef, SceneGraph } from '../../core'
import { isSameElementAfterChange } from './same-element-after-change'
import { useKeyWhileSame } from './use-key-while-same'

/**
 * The React key for the inspector of the selected element. It stays the same when only the id of a
 * room changes, as it does when the room's record comes or goes, so that the fields of the room
 * keep the focus. It is a count and not the key of an element, because a room could later take an
 * id that the inspector of another room still holds.
 */
export function useInspectorKey(element: ElementRef, graph: SceneGraph): number {
  return useKeyWhileSame({ element, graph }, isSameElementAfterChange)
}
