import type { ChangeSet } from './change-set'
import type { CommandOf } from './command'
import type { DispatchOutcome } from './dispatch-outcome'
import { patchBetween } from './document-patch'
import type { DocumentPatch } from './document-patch'
import type { HistoryEntry } from './history-entry'

/** Commands applied to the document one by one that end as one undo step. */
export interface OpenTransaction<Commands> {
  /** Adds one command to the transaction. */
  dispatch(command: CommandOf<Commands>): DispatchOutcome
  /** Ends the transaction as one history entry. */
  commit(): DispatchOutcome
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
  private readonly commands: CommandOf<Commands>[] = []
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

  commit(): DispatchOutcome {
    this.open = false
    const patch = patchBetween(this.start, this.host.state)
    const changes = this.host.readChanges(patch)
    this.host.record({ description: this.description, commands: this.commands, patch, changes })
    return { status: 'applied', changes }
  }

  isOpen(): boolean {
    return this.open
  }
}
