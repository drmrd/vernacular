import type { DispatchOutcome } from '../../core'
import type { EditorSession } from '../editor-session/editor-session'
import type { Transaction } from '../editor-session/transaction'
import type { HandleNotices } from './handle-notices'

const CLOSED_REFUSAL: DispatchOutcome = {
  status: 'rejected',
  rejection: {
    rule: 'session/closed',
    message: 'This project is closed, so the edit was not applied.',
    detail: null,
  },
}

/** A transaction that a closed handle gives: every step is refused, and nothing is open. */
function closedTransaction(refused: () => DispatchOutcome): Transaction {
  return {
    dispatch: refused,
    replace: refused,
    commit: refused,
    discard: () => undefined,
    isOpen: () => false,
  }
}

/**
 * Once the handle is closed, dispatch, transact, a new transaction, undo, and redo are refused and a notice is raised.
 * The methods are replaced on the session instance, so every holder of the session is covered.
 */
export function refuseEditsAfterClose(
  session: EditorSession,
  isClosed: () => boolean,
  notices: Pick<HandleNotices, 'raise'>,
): void {
  const refused = (): DispatchOutcome => {
    notices.raise('edit-refused-after-close')
    return CLOSED_REFUSAL
  }
  const unlessClosed = (edit: () => DispatchOutcome): DispatchOutcome =>
    isClosed() ? refused() : edit()
  const dispatchEdit = session.dispatch.bind(session)
  const undoEdit = session.undo.bind(session)
  const redoEdit = session.redo.bind(session)
  session.dispatch = (command) => unlessClosed(() => dispatchEdit(command))
  session.undo = () => unlessClosed(undoEdit)
  session.redo = () => unlessClosed(redoEdit)
  const transactEdit = session.transact.bind(session)
  const beginEdit = session.beginTransaction.bind(session)
  session.transact = (description, commands) =>
    unlessClosed(() => transactEdit(description, commands))
  session.beginTransaction = (description) =>
    isClosed() ? closedTransaction(refused) : beginEdit(description)
}
