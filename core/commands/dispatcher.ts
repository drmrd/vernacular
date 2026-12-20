import type { CommandOf } from './command'
import type { CommandRegistry } from './command-registry'
import { mergedPatch, restoreBefore } from './document-patch'
import type { DocumentPatch } from './document-patch'
import { History } from './history'
import type { HistoryEntry } from './history-entry'
import { recordAssignments } from './inverse-capture'

export interface DispatcherOptions {
  maxHistory?: number
}

/** The most undo steps a document keeps; an older step is dropped. */
export const DEFAULT_MAX_HISTORY = 200

export class Dispatcher<S extends object, Commands> {
  private readonly steps: History<Commands>

  constructor(
    private readonly state: S,
    private readonly registry: CommandRegistry<S, Commands>,
    options: DispatcherOptions = {},
  ) {
    this.steps = new History(options.maxHistory ?? DEFAULT_MAX_HISTORY)
  }

  dispatch(command: CommandOf<Commands>): void {
    this.steps.record(command, this.run(command))
  }

  undo(): boolean {
    const entry = this.steps.stepBack()
    if (entry === undefined) {
      return false
    }
    restoreBefore(this.state, entry.patch)
    return true
  }

  redo(): boolean {
    const entry = this.steps.takeUndone()
    if (entry === undefined) {
      return false
    }
    const patch = entry.commands.map((command) => this.run(command)).reduce(mergedPatch)
    this.steps.putBack({ ...entry, patch })
    return true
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
