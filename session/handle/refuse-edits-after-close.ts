import type { DispatchOutcome } from '../../core'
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
  const unlessClosed = (edit: () => DispatchOutcome): DispatchOutcome => {
    if (!isClosed()) return edit()
    notices.raise('edit-refused-after-close')
    return { status: 'unchanged' }
  }
  const dispatchEdit = session.dispatch.bind(session)
  const undoEdit = session.undo.bind(session)
  const redoEdit = session.redo.bind(session)
  session.dispatch = (command) => unlessClosed(() => dispatchEdit(command))
  session.undo = () => unlessClosed(undoEdit)
  session.redo = () => unlessClosed(redoEdit)
}
