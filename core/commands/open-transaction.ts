import { isEmptyChangeSet } from './change-set'
import type { ChangeSet } from './change-set'
import { asNewStep } from './command'
import type { CommandOf } from './command'
import type { DispatchOutcome } from './dispatch-outcome'
import { patchBetween, restoreAfter, restoreBefore } from './document-patch'
import type { DocumentPatch } from './document-patch'
import type { HistoryEntry } from './history-entry'

/** Commands applied to the document one by one that end as one undo step. */
export interface OpenTransaction<Commands> {
  /** Adds one command to the transaction. */
  dispatch(command: CommandOf<Commands>): DispatchOutcome
  /** Makes these commands the whole content of the transaction, in place of what it held. */
  replace(commands: readonly CommandOf<Commands>[]): DispatchOutcome
  /** Ends the transaction as one history entry. `unchanged` when it changed nothing in the end. */
  commit(): DispatchOutcome
  /** Ends the transaction and restores the committed document. */
  discard(): DispatchOutcome
  isOpen(): boolean
}

/** The answer to a step sent to a transaction that has ended. */
const TRANSACTION_ENDED: DispatchOutcome = {
  status: 'rejected',
  rejection: {
    rule: 'session/transaction-ended',
    message: 'The change in progress has already ended.',
    detail: null,
  },
}

/** What a transaction needs from the dispatcher that opened it. */
export interface TransactionHost<S, Commands> {
  readonly state: S
  /** Runs the command on the document and records no undo step. */
  step(command: CommandOf<Commands>): DispatchOutcome
  readChanges(patch: DocumentPatch): ChangeSet
  record(entry: HistoryEntry<Commands>): void
}

export class Transaction<S extends object, Commands> implements OpenTransaction<Commands> {
  /** The committed document: slices are immutable, so a shallow copy keeps it as it was. */
  private readonly start: S
  private commands: CommandOf<Commands>[] = []
  private open = true

  constructor(
    private readonly description: string,
    private readonly host: TransactionHost<S, Commands>,
  ) {
    this.start = { ...host.state }
  }

  dispatch(command: CommandOf<Commands>): DispatchOutcome {
    if (!this.open) return TRANSACTION_ENDED
    const outcome = this.host.step(command)
    if (outcome.status !== 'rejected') this.commands.push(command)
    return outcome
  }

  replace(commands: readonly CommandOf<Commands>[]): DispatchOutcome {
    if (!this.open) return TRANSACTION_ENDED
    const before = { ...this.host.state }
    this.restoreTo(this.start)
    const rejected = this.applyAllOrRestore(commands, before)
    if (rejected !== undefined) return rejected
    this.commands = [...commands]
    const changes = this.host.readChanges(patchBetween(before, this.host.state))
    return outcomeOf(changes)
  }

  commit(): DispatchOutcome {
    if (!this.open) return { status: 'unchanged' }
    this.open = false
    const patch = patchBetween(this.start, this.host.state)
    const changes = this.host.readChanges(patch)
    if (isEmptyChangeSet(changes)) {
      restoreBefore(this.host.state, patch)
      return { status: 'unchanged' }
    }
    const commands = this.commands.map((command) => asNewStep<Commands>(command))
    this.host.record({ description: this.description, commands, patch, changes })
    return { status: 'applied', changes }
  }

  discard(): DispatchOutcome {
    if (!this.open) return { status: 'unchanged' }
    this.open = false
    const back = patchBetween(this.host.state, this.start)
    restoreAfter(this.host.state, back)
    const changes = this.host.readChanges(back)
    return outcomeOf(changes)
  }

  /** The document as it was when the transaction opened. */
  committed(): S {
    return this.start
  }

  isOpen(): boolean {
    return this.open
  }

  /** Whether committing now would add an undo step: the transaction is open and holds a command. */
  hasSteps(): boolean {
    return this.open && this.commands.length > 0
  }

  /**
   * Applies the commands in order and returns the first rejection. A rejection or a fault puts the
   * document back as `before`, so a replace that fails leaves the transaction as it was.
   */
  private applyAllOrRestore(
    commands: readonly CommandOf<Commands>[],
    before: S,
  ): DispatchOutcome | undefined {
    let appliedAll = false
    try {
      for (const command of commands) {
        const outcome = this.host.step(command)
        if (outcome.status === 'rejected') return outcome
      }
      appliedAll = true
      return undefined
    } finally {
      if (!appliedAll) this.restoreTo(before)
    }
  }

  private restoreTo(document: S): void {
    restoreAfter(this.host.state, patchBetween(this.host.state, document))
  }
}

/** `applied` with the changes, or `unchanged` when there are none. */
function outcomeOf(changes: ChangeSet): DispatchOutcome {
  return isEmptyChangeSet(changes) ? { status: 'unchanged' } : { status: 'applied', changes }
}
