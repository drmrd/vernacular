import type { ChangeSet } from '../../core'

/** What subscribers of a session are told after a change. */
export interface SessionChange {
  /** What changed in the project as the views show it. */
  readonly working: ChangeSet
  /** What changed in the project as it is saved, or null when that stayed as it was. */
  readonly committed: ChangeSet | null
  /** Present when an undo, a redo, or a revert made the change, and absent otherwise. */
  readonly fromHistory?: true
}
