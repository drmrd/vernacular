import { vi } from 'vitest'
import type { ProjectCommand } from '../../core'
import type { EditorSession, Transaction } from '../../bridge'

interface Held {
  isOpen(): boolean
  commands: readonly ProjectCommand[]
}

// The transaction with the commands it holds noted in `held`.
function noting(transaction: Transaction, held: Held, listHeld: () => void): Transaction {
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
      listHeld()
      return transaction.commit()
    },
    discard() {
      held.commands = []
      transaction.discard()
    },
  }
}

/**
 * Lists the commands that reached the history of a session since this call: each `dispatch`, and
 * the commands that a transaction held when it committed. A write that comes while a transaction
 * is open commits it first, so the transaction is listed before that write. A discarded
 * transaction lists nothing. A drag that goes through a transaction never calls `dispatch`, so a
 * test that reads only a spy on `dispatch` would see no command from it.
 */
export function recordSentCommands(session: EditorSession): {
  commands: () => ProjectCommand[]
  types: () => string[]
} {
  const sent: ProjectCommand[] = []
  const realDispatch = session.dispatch.bind(session)
  const realBegin = session.beginTransaction.bind(session)
  let current: Held | undefined
  const listHeld = (): void => {
    if (current?.isOpen()) sent.push(...current.commands)
  }
  vi.spyOn(session, 'dispatch').mockImplementation((command) => {
    listHeld()
    sent.push(command)
    return realDispatch(command)
  })
  vi.spyOn(session, 'beginTransaction').mockImplementation((description) => {
    listHeld()
    const transaction = realBegin(description)
    current = { isOpen: () => transaction.isOpen(), commands: [] }
    return noting(transaction, current, listHeld)
  })
  return { commands: () => [...sent], types: () => sent.map((command) => command.type) }
}
