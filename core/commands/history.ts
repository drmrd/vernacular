import type { ChangeSet } from './change-set'
import type { CommandOf } from './command'
import type { DocumentPatch, SliceValue } from './document-patch'
import type { HistoryEntry } from './history-entry'

/** The undo steps of a document, and the steps that were undone and can be redone. */
export class History<Commands> {
  private readonly done: HistoryEntry<Commands>[] = []
  private readonly undone: HistoryEntry<Commands>[] = []

  constructor(private readonly limit: number) {}

  /** The steps that can be undone, the oldest first. */
  entries(): readonly HistoryEntry<Commands>[] {
    return [...this.done]
  }

  /** The slices before and after each step that can be undone or redone. */
  recordedValues(): readonly SliceValue[] {
    return [...this.done, ...this.undone]
      .flatMap((entry) => entry.patch)
      .flatMap(({ before, after }) => [before, after])
  }

  /**
   * The newest step that was not taken back. A step that took another one back leads to the step
   * beneath that one, because what lies between the two was taken back as well. None stands when
   * the step that was taken back has left the history: every older step left before it.
   */
  standing(): HistoryEntry<Commands> | undefined {
    let entry = this.done.at(-1)
    while (entry?.reverts !== undefined) {
      entry = this.done[this.done.indexOf(entry.reverts) - 1]
    }
    return entry
  }

  canUndo(): boolean {
    return this.done.length > 0
  }

  canRedo(): boolean {
    return this.undone.length > 0
  }

  /** Adds the command that replaced the slices of the patch, as a step of its own. */
  record(command: CommandOf<Commands>, patch: DocumentPatch, changes: ChangeSet): void {
    this.add({ description: command.description, commands: [command], patch, changes })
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

  /** Drops the steps that were undone, so they can no longer be redone. */
  forgetUndone(): void {
    this.undone.length = 0
  }

  /** Adds a step. The steps that were undone can no longer be redone. */
  add(entry: HistoryEntry<Commands>): void {
    this.done.push(entry)
    if (this.done.length > this.limit) this.done.shift()
    this.forgetUndone()
  }
}
