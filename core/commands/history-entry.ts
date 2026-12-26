import { reverseChangeSet } from './change-set'
import type { ChangeSet } from './change-set'
import type { CommandOf } from './command'
import type { DocumentPatch } from './document-patch'
import type { ProjectCommandMap } from './project-command-map'

/** One undo step, as plain data that can be copied and logged. */
export interface HistoryEntry<Commands = ProjectCommandMap> {
  readonly description: string
  /** The commands of the step, in the order they ran. */
  readonly commands: readonly CommandOf<Commands>[]
  /** The slices the step replaced, held by reference. */
  readonly patch: DocumentPatch
  readonly changes: ChangeSet
  /** The step that this one took back. Such a step ran no command: read its patch and its changes. */
  readonly reverts?: HistoryEntry<Commands>
}

/** The step that takes the given one back: the same slices, with before and after exchanged. */
export function revertingEntry<Commands>(step: HistoryEntry<Commands>): HistoryEntry<Commands> {
  return {
    description: `Revert: ${step.description}`,
    commands: [],
    patch: step.patch.map(({ key, before, after }) => ({ key, before: after, after: before })),
    changes: reverseChangeSet(step.changes),
    reverts: step,
  }
}
