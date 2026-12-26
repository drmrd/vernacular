import { isEmptyChangeSet, reverseChangeSet } from './change-set'
import type { ChangeSet } from './change-set'
import type { CommandOf } from './command'
import type { CommandRegistry } from './command-registry'
import type { DispatchOutcome } from './dispatch-outcome'
import { restoreAfter, restoreBefore } from './document-patch'
import type { DocumentPatch, SliceValue } from './document-patch'
import { History } from './history'
import { revertingEntry } from './history-entry'
import type { HistoryEntry } from './history-entry'
import { recordAssignments } from './inverse-capture'
import { Transaction } from './open-transaction'
import type { OpenTransaction } from './open-transaction'
import { partChanges } from './part-changes'
import { rejectionOf } from './rejection-of'

export interface DispatcherOptions {
  maxHistory?: number
  /** What a patch changed. Without it, each changed top-level key is listed as a part. */
  readChanges?: (patch: DocumentPatch) => ChangeSet
}

/** The most undo steps a document keeps; an older step is dropped. */
export const DEFAULT_MAX_HISTORY = 200

export class Dispatcher<S extends object, Commands> {
  private readonly steps: History<Commands>
  private readonly readChanges: (patch: DocumentPatch) => ChangeSet
  private open: Transaction<S, Commands> | undefined

  constructor(
    private readonly state: S,
    private readonly registry: CommandRegistry<S, Commands>,
    options: DispatcherOptions = {},
  ) {
    this.readChanges = options.readChanges ?? partChanges
    this.steps = new History(options.maxHistory ?? DEFAULT_MAX_HISTORY)
  }

  /**
   * Atomic: a command that breaks a rule is rejected, one that fails for any other reason, or whose
   * changes cannot be read, is thrown, and neither leaves a trace.
   */
  dispatch(command: CommandOf<Commands>): DispatchOutcome {
    this.open?.commit()
    return this.run(command, (patch) => this.record(command, patch))
  }

  /** Opens a transaction: its commands change the document and end as one undo step. */
  begin(description: string): OpenTransaction<Commands> {
    this.open?.commit()
    this.open = new Transaction(description, {
      state: this.state,
      step: (command) => this.run(command, (patch) => this.settle(patch)),
      readChanges: this.readChanges,
      record: (entry) => this.steps.add(entry),
    })
    return this.open
  }

  /** Applies the commands as one undo step, or none of them. */
  transact(description: string, commands: readonly CommandOf<Commands>[]): DispatchOutcome {
    const transaction = this.begin(description)
    try {
      const outcome = transaction.replace(commands)
      if (outcome.status === 'rejected') {
        transaction.discard()
        return outcome
      }
    } catch (fault) {
      transaction.discard()
      throw fault
    }
    return transaction.commit()
  }

  /** The document without the open transaction: a copy taken when it opened, else the document. */
  committed(): Readonly<S> {
    return this.open?.isOpen() ? this.open.committed() : this.state
  }

  /** Applies the command and settles its patch. A command that fails leaves no trace. */
  private run(
    command: CommandOf<Commands>,
    settle: (patch: DocumentPatch) => DispatchOutcome,
  ): DispatchOutcome {
    const handler = this.registry.handlerFor(command.type)
    if (handler === undefined) {
      throw new Error(`No handler registered for command "${command.type}"`)
    }
    const { state, patch } = recordAssignments(this.state)
    try {
      handler.apply(state, command.params)
      return settle(patch())
    } catch (cause) {
      restoreBefore(this.state, patch())
      const rejection = rejectionOf(cause)
      if (rejection !== null) return { status: 'rejected', rejection }
      throw new Error(`Command "${command.type}" failed and was rolled back`, {
        cause,
      })
    }
  }

  undo(): DispatchOutcome {
    this.open?.commit()
    const entry = this.steps.stepBack()
    if (entry === undefined) return { status: 'unchanged' }
    restoreBefore(this.state, entry.patch)
    return { status: 'applied', changes: reverseChangeSet(entry.changes) }
  }

  /** Puts back the slices as the step left them. No handler runs again. */
  redo(): DispatchOutcome {
    this.open?.commit()
    const entry = this.steps.stepForward()
    if (entry === undefined) return { status: 'unchanged' }
    restoreAfter(this.state, entry.patch)
    return { status: 'applied', changes: entry.changes }
  }

  /** The newest step that was not taken back, or none while the open transaction holds a step. */
  standingStep(): HistoryEntry<Commands> | undefined {
    return this.open?.hasSteps() === true ? undefined : this.steps.standing()
  }

  /**
   * Takes the standing step back as a new step, which undo reverts. No handler runs. For any other
   * step it is `unchanged` and leaves the history and the open transaction alone.
   */
  revert(step: HistoryEntry<Commands>): DispatchOutcome {
    if (step !== this.standingStep()) return { status: 'unchanged' }
    this.open?.commit()
    const entry = revertingEntry(step)
    restoreAfter(this.state, entry.patch)
    this.steps.add(entry)
    return { status: 'applied', changes: entry.changes }
  }

  canUndo(): boolean {
    return this.open?.hasSteps() === true || this.steps.canUndo()
  }

  /** False while the open transaction holds a step: a redo would commit it and clear the redo stack. */
  canRedo(): boolean {
    return this.open?.hasSteps() !== true && this.steps.canRedo()
  }

  /** Leaves nothing to redo. The document and the steps that can be undone stay as they are. */
  forgetUndone(): void {
    this.steps.forgetUndone()
  }

  /** The steps that can be undone, the oldest first. */
  history(): readonly HistoryEntry<Commands>[] {
    return this.steps.entries()
  }

  /** The slices before and after each step that can be undone or redone. */
  recordedValues(): readonly SliceValue[] {
    return this.steps.recordedValues()
  }

  /** A command that leaves the content as it was is undone at once and is `unchanged`. */
  private settle(patch: DocumentPatch): DispatchOutcome {
    const changes = this.readChanges(patch)
    if (isEmptyChangeSet(changes)) {
      restoreBefore(this.state, patch)
      return { status: 'unchanged' }
    }
    return { status: 'applied', changes }
  }

  /** Settles the patch and adds the command to the history when it changed the content. */
  private record(command: CommandOf<Commands>, patch: DocumentPatch): DispatchOutcome {
    const outcome = this.settle(patch)
    if (outcome.status === 'applied') this.steps.record(command, patch, outcome.changes)
    return outcome
  }
}
