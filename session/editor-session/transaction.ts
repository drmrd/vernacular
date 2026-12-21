import type {
  ChangeSet,
  Dispatcher,
  DispatchOutcome,
  OpenTransaction,
  Project,
  ProjectCommand,
  ProjectCommandMap,
} from '../../core'

/** Commands applied to the project one by one that end as one undo step. */
export interface Transaction {
  /** Adds one command to the transaction. */
  dispatch(command: ProjectCommand): DispatchOutcome
  /** Makes these commands the whole content of the transaction, in place of what it held. */
  replace(commands: readonly ProjectCommand[]): DispatchOutcome
  /** Ends the transaction as one history entry. `unchanged` when it changed nothing in the end. */
  commit(): DispatchOutcome
  /** Ends the transaction and restores the committed project. */
  discard(): void
  isOpen(): boolean
}

/** What a transaction tells the session that opened it. */
export interface TransactionListener {
  /** A step, a replace, or a discard changed the project that the views show. */
  stepped(changes: ChangeSet): void
  /** The commit changed the project as it is saved. */
  committed(changes: ChangeSet): void
}

/** The transaction of a session over the one that its dispatcher opened. */
export function sessionTransaction(
  open: OpenTransaction<ProjectCommandMap>,
  listener: TransactionListener,
): Transaction {
  return {
    dispatch(command) {
      const outcome = open.dispatch(command)
      if (outcome.status === 'applied') listener.stepped(outcome.changes)
      return outcome
    },
    replace(commands) {
      const outcome = open.replace(commands)
      if (outcome.status === 'applied') listener.stepped(outcome.changes)
      return outcome
    },
    commit() {
      const outcome = open.commit()
      if (outcome.status === 'applied') listener.committed(outcome.changes)
      return outcome
    },
    discard() {
      const outcome = open.discard()
      if (outcome.status === 'applied') listener.stepped(outcome.changes)
    },
    isOpen: () => open.isOpen(),
  }
}

/** The one open transaction of a session. */
export interface TransactionKeeper {
  /** Opens a transaction, after it commits the one that is open. */
  begin(description: string): Transaction
  /**
   * Commits the open transaction through its own handle, so that subscribers hear the commit before
   * another write.
   */
  commitOpen(): void
}

export function keepTransactions(
  dispatcher: Dispatcher<Project, ProjectCommandMap>,
  listener: TransactionListener,
): TransactionKeeper {
  let open: Transaction | undefined
  const commitOpen = (): void => {
    open?.commit()
  }
  return {
    begin(description) {
      commitOpen()
      open = sessionTransaction(dispatcher.begin(description), listener)
      return open
    },
    commitOpen,
  }
}
