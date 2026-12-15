import { roomAfterChange, type ElementRef, type Project } from '../../core'
import type { EditorSession } from '../../session'
import type { SelectionStore } from './selection-store'

const isRoom = (element: ElementRef): boolean => element.kind === 'room'

/**
 * Keeps each selected room selected when its id changes: a room's id moves between its faces and
 * its record when the record comes or goes, by a dispatch, an undo, or a redo. Returns the
 * unsubscribe function.
 */
export function followSelectedRooms(session: EditorSession, selection: SelectionStore): () => void {
  let previous: Readonly<Project> | undefined
  // Commands replace the top-level fields of the project they change, so a shallow copy keeps
  // the project as it was before the next change. Only a selected room needs it.
  const remember = (): void => {
    previous = selection.getSelectedElements().some(isRoom)
      ? { ...session.getProject() }
      : undefined
  }
  const stillPresent = (element: ElementRef): boolean =>
    session.getSceneGraph().rooms.some((room) => room.element.id === element.id)
  const follow = (before: Readonly<Project>): void => {
    const selected = selection.getSelectedElements()
    const followed = selected.map((element) =>
      !isRoom(element) || stillPresent(element)
        ? element
        : (roomAfterChange(before, session.getProject(), element) ?? element),
    )
    if (followed.some((element, index) => element !== selected[index])) {
      selection.setSelection(followed)
    }
  }
  remember()
  const stopRemembering = selection.subscribe(remember)
  const stopFollowing = session.subscribe(() => {
    if (previous !== undefined) follow(previous)
    remember()
  })
  return () => {
    stopRemembering()
    stopFollowing()
  }
}
