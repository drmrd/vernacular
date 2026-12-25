import type { CodecOptions } from '../../core'

/** What a durable workspace store is built with: the options of its codec, and what it may miss. */
export interface WorkspaceStoreOptions extends CodecOptions {
  /** Whether a store of this browser did not answer at the start, so projects may be missing. */
  readonly mayMissProjects?: boolean
  /** The ids that mean, or may mean, a project of the store that did not answer. */
  readonly unreachedIds?: readonly string[]
}
