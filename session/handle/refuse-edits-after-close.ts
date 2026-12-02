import type { EditorSession } from '../editor-session/editor-session'
import type { HandleNotices } from './handle-notices'

/**
 * Makes the dispatch of the session refuse a command once the handle is closed, and raises a notice.
 * It replaces `dispatch` on the session itself, so every holder of the session is covered.
 * Only dispatched commands are refused; `undo` and `redo` are not guarded.
 */
export function refuseEditsAfterClose(
  session: EditorSession,
  isClosed: () => boolean,
  notices: Pick<HandleNotices, 'raise'>,
): void {
  const dispatchEdit = session.dispatch.bind(session)
  session.dispatch = (command) => {
    if (isClosed()) {
      notices.raise('edit-refused-after-close')
      return
    }
    dispatchEdit(command)
  }
}
