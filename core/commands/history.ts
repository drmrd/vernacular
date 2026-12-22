import { isEmptyChangeSet } from './change-set'
import type { ChangeSet } from './change-set'
import { asNewStep } from './command'
import type { CommandOf, LegacyCoalescing } from './command'
import { mergedPatch } from './document-patch'
import type { DocumentPatch } from './document-patch'
import type { HistoryEntry } from './history-entry'

/** The undo steps of a document, and the steps that were undone and can be redone. */
export class History<Commands> {
  private readonly done: HistoryEntry<Commands>[] = []
  private readonly undone: HistoryEntry<Commands>[] = []
  /** The steps that a transaction added whole: no later command merges into them. */
  private readonly wholeSteps = new WeakSet<HistoryEntry<Commands>>()

  constructor(
    private readonly limit: number,
    private readonly readChanges: (patch: DocumentPatch) => ChangeSet,
  ) {}

  /** The steps that can be undone, the oldest first. */
  entries(): readonly HistoryEntry<Commands>[] {
    return [...this.done]
  }

  canUndo(): boolean {
    return this.done.length > 0
  }

  canRedo(): boolean {
    return this.undone.length > 0
  }

  /**
   * Adds the command that replaced the slices of the patch, as a step of its own or merged into the
   * newest one. Either way the steps that were undone can no longer be redone. A reader that throws
   * leaves every step as it was.
   */
  record(
    command: CommandOf<Commands> & LegacyCoalescing<Commands>,
    patch: DocumentPatch,
    changes: ChangeSet,
  ): void {
    const newest = this.done.at(-1)
    const newestCommand = newest?.commands.at(-1)
    const mergeable = newest !== undefined && !this.wholeSteps.has(newest)
    const merged = mergeable && newestCommand && command.coalesceWith?.(newestCommand)
    if (newest && merged) this.replaceNewest(merged, mergedPatch(newest.patch, patch))
    else this.push(entryOf(command, patch, changes))
  }

  /** Moves the newest step to the undone ones and returns it. */
  stepBack(): HistoryEntry<Commands> | undefined {
    const entry = this.done.pop()
    if (entry !== undefined) this.undone.push(entry)
    return entry
  }

  /** Moves the step that was undone last back to the end of the steps and returns it. */
  stepForward(): HistoryEntry<Commands> | undefined {
    const entry = this.undone.pop()
    if (entry !== undefined) this.done.push(entry)
    return entry
  }

  /**
   * Adds a whole step, as a transaction commits it: no later command merges into it, and the steps
   * that were undone can no longer be redone.
   */
  add(entry: HistoryEntry<Commands>): void {
    this.wholeSteps.add(entry)
    this.push(entry)
  }

  private push(entry: HistoryEntry<Commands>): void {
    this.done.push(entry)
    if (this.done.length > this.limit) this.done.shift()
    this.undone.length = 0
  }

  /**
   * The newest step as one with the command merged in. A step that ends where it began goes away.
   * Either way the steps that were undone can no longer be redone.
   */
  private replaceNewest(command: CommandOf<Commands>, patch: DocumentPatch): void {
    const changes = this.readChanges(patch)
    this.done.pop()
    this.undone.length = 0
    if (!isEmptyChangeSet(changes)) this.done.push(entryOf(command, patch, changes))
  }
}

function entryOf<Commands>(
  command: CommandOf<Commands>,
  patch: DocumentPatch,
  changes: ChangeSet,
): HistoryEntry<Commands> {
  return {
    description: command.description,
    commands: [asNewStep<Commands>(command)],
    patch,
    changes,
  }
}
