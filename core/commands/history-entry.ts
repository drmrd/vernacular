import type { ChangeSet } from './change-set'
import type { CommandOf } from './command'
import type { DocumentPatch } from './document-patch'
import type { ProjectCommandMap } from './project-command-map'

/** One undo step, as plain data that can be copied and logged. */
export interface HistoryEntry<Commands = ProjectCommandMap> {
  readonly description: string
  /** The commands of the step, in the order they ran. A merged step keeps only its last command. */
  readonly commands: readonly CommandOf<Commands>[]
  /** The slices the step replaced, held by reference. */
  readonly patch: DocumentPatch
  readonly changes: ChangeSet
}
