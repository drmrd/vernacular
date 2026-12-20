import type { EditorSession } from '../editor-session/editor-session'
import type { HandleNotices } from './handle-notices'

/**
 * Once the handle is closed, dispatch, undo, and redo are refused and a notice is raised.
 * The methods are replaced on the session instance, so every holder of the session is covered.
 */
export function refuseEditsAfterClose(
  session: EditorSession,
  isClosed: () => boolean,
  notices: Pick<HandleNotices, 'raise'>,
): void {
  const refusesEdit = (): boolean => {
    const closed = isClosed()
    if (closed) {
      notices.raise('edit-refused-after-close')
    }
    return closed
  }
  const dispatchEdit = session.dispatch.bind(session)
  const undoEdit = session.undo.bind(session)
  const redoEdit = session.redo.bind(session)
  session.dispatch = (command) => (refusesEdit() ? { status: 'unchanged' } : dispatchEdit(command))
  session.undo = () => !refusesEdit() && undoEdit()
  session.redo = () => !refusesEdit() && redoEdit()
}
