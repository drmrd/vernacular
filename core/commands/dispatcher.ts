import { isEmptyChangeSet, reverseChangeSet } from './change-set'
import type { ChangeSet } from './change-set'
import type { CommandOf } from './command'
import type { CommandRegistry } from './command-registry'
import type { DispatchOutcome } from './dispatch-outcome'
import { restoreAfter, restoreBefore } from './document-patch'
import type { DocumentPatch } from './document-patch'
import { History } from './history'
import type { HistoryEntry } from './history-entry'
import { recordAssignments } from './inverse-capture'
import { partChanges } from './part-changes'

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

  constructor(
    private readonly state: S,
    private readonly registry: CommandRegistry<S, Commands>,
    options: DispatcherOptions = {},
  ) {
    this.readChanges = options.readChanges ?? partChanges
    this.steps = new History(options.maxHistory ?? DEFAULT_MAX_HISTORY, this.readChanges)
  }

  /** A command that leaves the content as it was is undone at once and leaves no step. */
  dispatch(command: CommandOf<Commands>): DispatchOutcome {
    const patch = this.run(command)
    const changes = this.readChanges(patch)
    if (isEmptyChangeSet(changes)) {
      restoreBefore(this.state, patch)
      return { status: 'unchanged' }
    }
    this.steps.record(command, patch, changes)
    return { status: 'applied', changes }
  }

  undo(): DispatchOutcome {
    const entry = this.steps.stepBack()
    if (entry === undefined) return { status: 'unchanged' }
    restoreBefore(this.state, entry.patch)
    return { status: 'applied', changes: reverseChangeSet(entry.changes) }
  }

  /** Puts back the slices as the step left them. No handler runs again. */
  redo(): DispatchOutcome {
    const entry = this.steps.stepForward()
    if (entry === undefined) return { status: 'unchanged' }
    restoreAfter(this.state, entry.patch)
    return { status: 'applied', changes: entry.changes }
  }

  canUndo(): boolean {
    return this.steps.canUndo()
  }

  canRedo(): boolean {
    return this.steps.canRedo()
  }

  /** The steps that can be undone, the oldest first. */
  history(): readonly HistoryEntry<Commands>[] {
    return this.steps.entries()
  }

  /** Runs the handler of the command and returns what it replaced in the state. */
  private run(command: CommandOf<Commands>): DocumentPatch {
    const handler = this.registry.handlerFor(command.type)
    if (handler === undefined) {
      throw new Error(`No handler registered for command "${command.type}"`)
    }
    const { state, patch } = recordAssignments(this.state)
    try {
      handler.apply(state, command.params)
    } catch (cause) {
      // Atomic on error: put the replaced slices back so a failed command leaves no trace.
      restoreBefore(this.state, patch())
      throw new Error(`Command "${command.type}" failed and was rolled back`, {
        cause,
      })
    }
    return patch()
  }
}
