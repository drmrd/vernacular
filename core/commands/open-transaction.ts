import { isEmptyChangeSet } from './change-set'
import type { ChangeSet } from './change-set'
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
    this.commands.push(command)
    return this.host.step(command)
  }

  replace(commands: readonly CommandOf<Commands>[]): DispatchOutcome {
    const before = { ...this.host.state }
    restoreAfter(this.host.state, patchBetween(this.host.state, this.start))
    for (const command of commands) this.host.step(command)
    this.commands = [...commands]
    const changes = this.host.readChanges(patchBetween(before, this.host.state))
    return isEmptyChangeSet(changes) ? { status: 'unchanged' } : { status: 'applied', changes }
  }

  commit(): DispatchOutcome {
    this.open = false
    const patch = patchBetween(this.start, this.host.state)
    const changes = this.host.readChanges(patch)
    if (isEmptyChangeSet(changes)) {
      restoreBefore(this.host.state, patch)
      return { status: 'unchanged' }
    }
    this.host.record({ description: this.description, commands: this.commands, patch, changes })
    return { status: 'applied', changes }
  }

  discard(): DispatchOutcome {
    this.open = false
    const back = patchBetween(this.host.state, this.start)
    restoreAfter(this.host.state, back)
    const changes = this.host.readChanges(back)
    return isEmptyChangeSet(changes) ? { status: 'unchanged' } : { status: 'applied', changes }
  }

  /** The document as it was when the transaction opened. */
  committed(): S {
    return this.start
  }

  isOpen(): boolean {
    return this.open
  }
}
