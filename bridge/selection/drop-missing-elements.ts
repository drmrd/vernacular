import { BUILTIN_ELEMENT_KINDS, withoutMissingElements } from '../../core'
import type { EditorSession } from '../../session'
import { isRoom, isRoomOfPlan } from './room-selection-follower'
import type { SelectionStore } from './selection-store'

/** An open transaction works on the live project, and the committed one is then a copy. */
const holdsOpenTransaction = (session: EditorSession): boolean =>
  session.getProject() !== session.getCommittedProject()

/**
 * Takes the references of removed elements out of the selection. Returns the unsubscribe function.
 * While a transaction is open nothing is dropped, because an element can go and come back in it.
 * Attach it after `followSelectedRooms`, so that a room with a new id is followed and not dropped.
 */
export function dropMissingElements(session: EditorSession, selection: SelectionStore): () => void {
  return session.subscribe(() => {
    if (holdsOpenTransaction(session)) return
    const selected = selection.getSelectedElements()
    const present = withoutMissingElements(
      session.getProject(),
      BUILTIN_ELEMENT_KINDS,
      selected,
    ).filter((element) => !isRoom(element) || isRoomOfPlan(session, element))
    if (present.length < selected.length) selection.setSelection(present)
  })
}
