import type { EditorSession } from '../editor-session/editor-session'
import type { HandleNotices } from './handle-notices'

/**
 * Makes the dispatch, undo, and redo of the session refuse once the handle is closed, and raises a notice.
 * It replaces those methods on the session itself, so every holder of the session is covered.
 * Dispatched commands, undo, and redo are refused.
 */
export function refuseEditsAfterClose(
  session: EditorSession,
  isClosed: () => boolean,
  notices: Pick<HandleNotices, 'raise'>,
): void {
  const refuseWhenClosed = (): boolean => {
    if (isClosed()) notices.raise('edit-refused-after-close')
    return isClosed()
  }
  const dispatchEdit = session.dispatch.bind(session)
  const undoEdit = session.undo.bind(session)
  const redoEdit = session.redo.bind(session)
  session.dispatch = (command) => {
    if (!refuseWhenClosed()) dispatchEdit(command)
  }
  session.undo = () => !refuseWhenClosed() && undoEdit()
  session.redo = () => !refuseWhenClosed() && redoEdit()
}
