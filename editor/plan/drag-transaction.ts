import type { DispatchOutcome, ProjectCommand } from '../../core'
import type { EditorSession, Transaction } from '../../bridge'

/** One drag as one undo step: each update states the whole drag so far. */
export interface DragTransaction {
  /** Opens the transaction on the first call, then replaces what it holds. */
  update(commands: readonly ProjectCommand[]): DispatchOutcome
  commit(): DispatchOutcome
  /** Restores the committed project. */
  cancel(): void
  isActive(): boolean
}

export function createDragTransaction(
  session: EditorSession,
  description: string,
): DragTransaction {
  let transaction: Transaction | undefined
  return {
    update(commands) {
      transaction ??= session.beginTransaction(description)
      return transaction.replace(commands)
    },
    commit: () => transaction?.commit() ?? { status: 'unchanged' },
    cancel: () => transaction?.discard(),
    isActive: () => transaction?.isOpen() ?? false,
  }
}
