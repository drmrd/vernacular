import {
  isEmptyChangeSet,
  partChanged,
  roomAfterChange,
  type ChangeSet,
  type ElementRef,
  type SceneGraph,
} from '../../core'
import type { EditorSession } from '../../session'
import type { SelectionStore } from './selection-store'

const isRoom = (element: ElementRef): boolean => element.kind === 'room'

/**
 * Whether the change can give a room another id. Any element counts, so that a kind whose stored
 * record makes walls needs no edit here.
 */
function canMoveARoom(changes: ChangeSet): boolean {
  return partChanged(changes, 'roomRecords') || !isEmptyChangeSet({ ...changes, parts: [] })
}

/**
 * Keeps each selected room selected when its id changes: a room's id moves between its faces and
 * its record when the record comes or goes, by a dispatch, an undo, or a redo. Returns the
 * unsubscribe function.
 */
export function followSelectedRooms(session: EditorSession, selection: SelectionStore): () => void {
  let previous: SceneGraph | undefined
  // Only a selected room needs the scene graph as it was before the next change.
  const remember = (): void => {
    previous = selection.getSelectedElements().some(isRoom) ? session.getSceneGraph() : undefined
  }
  const stillPresent = (element: ElementRef): boolean =>
    session.getSceneGraph().rooms.some((room) => room.element.id === element.id)
  /** Returns whether it changed the selection. */
  const follow = (before: SceneGraph): boolean => {
    const selected = selection.getSelectedElements()
    const followed = selected.map((element) =>
      !isRoom(element) || stillPresent(element)
        ? element
        : (roomAfterChange(before, session.getSceneGraph(), element) ?? element),
    )
    const changed = followed.some((element, index) => element !== selected[index])
    if (changed) selection.setSelection(followed)
    return changed
  }
  remember()
  const stopRemembering = selection.subscribe(remember)
  const stopFollowing = session.subscribe(({ working }) => {
    if (previous === undefined || !canMoveARoom(working)) return
    // A changed selection already refreshed `previous` through its own listener.
    if (!follow(previous)) remember()
  })
  return () => {
    stopRemembering()
    stopFollowing()
  }
}
