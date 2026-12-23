import { vi } from 'vitest'
import type { ProjectCommand } from '../../core'
import type { EditorSession, Transaction } from '../../bridge'

interface Held {
  isOpen(): boolean
  commands: readonly ProjectCommand[]
}

// The transaction with the commands it holds noted in `held`, and listed when its commit records
// a step.
function noting(transaction: Transaction, held: Held, listed: () => unknown): Transaction {
  return {
    ...transaction,
    dispatch(command) {
      held.commands = [...held.commands, command]
      return transaction.dispatch(command)
    },
    replace(commands) {
      held.commands = [...commands]
      return transaction.replace(commands)
    },
    commit() {
      const outcome = transaction.commit()
      if (outcome.status === 'applied') listed()
      return outcome
    },
    discard() {
      held.commands = []
      transaction.discard()
    },
  }
}

/**
 * Lists the commands that reached the history of a session since this call: each `dispatch`, and
 * the commands that a transaction held when its commit recorded a step. A write that comes while a
 * transaction is open commits it first, so the transaction is listed before that write. A
 * discarded transaction, and one that committed with nothing changed, list nothing. A drag that
 * goes through a transaction never calls `dispatch`, so a test that reads only a spy on `dispatch`
 * would see no command from it.
 */
export function recordSentCommands(session: EditorSession): {
  commands: () => ProjectCommand[]
  types: () => string[]
} {
  const sent: ProjectCommand[] = []
  const realDispatch = session.dispatch.bind(session)
  const realBegin = session.beginTransaction.bind(session)
  const realCommitInProgress = session.commitChangeInProgress.bind(session)
  let current: Held | undefined
  let commitNotices = 0
  session.subscribe((change) => {
    if (change.committed !== null) commitNotices += 1
  })
  // Commits the open transaction through the session, and lists it only when that told subscribers
  // of a commit: a transaction that changed nothing in the end records no step.
  const listHeld = (): void => {
    const open = current
    if (!open?.isOpen()) return
    const noticesBefore = commitNotices
    realCommitInProgress()
    if (commitNotices > noticesBefore) sent.push(...open.commands)
  }
  vi.spyOn(session, 'dispatch').mockImplementation((command) => {
    listHeld()
    sent.push(command)
    return realDispatch(command)
  })
  vi.spyOn(session, 'beginTransaction').mockImplementation((description) => {
    listHeld()
    const transaction = realBegin(description)
    const held: Held = { isOpen: () => transaction.isOpen(), commands: [] }
    current = held
    return noting(transaction, held, () => sent.push(...held.commands))
  })
  return { commands: () => [...sent], types: () => sent.map((command) => command.type) }
}
