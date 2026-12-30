import type { DocumentStore, ProjectLockHold } from '../../storage'
import type { RecordKeeper } from './handle-record'
import type { DocumentHandle, OpenRequest } from './handle-types'

/** The lock of a handle that ended and gave its lock away, or why it did not end. */
export type HandOver =
  | { readonly ok: true; readonly hold: ProjectLockHold }
  | { readonly ok: false; readonly message: string }

/** What the session layer keeps of a handle besides its public members. */
export interface HandleInternals {
  readonly request: OpenRequest
  readonly store: DocumentStore
  /** The version of the application, which an export of the handle writes into its archive. */
  readonly build: string
  /** The record writes of the handle, which a restore passes on to the handle after it. */
  readonly records: RecordKeeper
  /**
   * Ends the handle as a close does, keeps the lock, and gives it to the caller. `beforeEnd`, when
   * given, runs after the last write and before the handle ends. It runs again, after a write of
   * what is unsaved, when a committed change arrived while it ran or when work is left. A step that
   * rejects gives `{ ok: false, message }` and leaves the handle open, as a write that failed does.
   */
  handOver(beforeEnd?: () => Promise<void>): Promise<HandOver>
  /**
   * Ends the handle at once, without its unsaved changes, and gives the lock to the caller once the
   * write that runs has ended, whatever its outcome. No write starts afterward.
   */
  endWithoutSaving(): Promise<HandOver>
  /** From now on the handle writes no recovery snapshot and removes none; its saves go on. */
  leaveSnapshots(): void
  /** Whether the handle writes and removes no recovery snapshot. Reads memory only. */
  readonly leavesSnapshots: () => boolean
  /** Whether the store holds the project of the handle. Reads memory only. */
  readonly stored: () => boolean
}

const internalsByHandle = new WeakMap<DocumentHandle, HandleInternals>()

/** Records what the session layer keeps of a handle that it built. */
export function registerHandle(handle: DocumentHandle, internals: HandleInternals): void {
  internalsByHandle.set(handle, internals)
}

/** What the session layer keeps of a handle, or undefined when it did not build the handle. */
export function findInternals(handle: DocumentHandle): HandleInternals | undefined {
  return internalsByHandle.get(handle)
}

/** What the session layer keeps of the handle. Throws when the session layer did not build it. */
export function internalsOf(handle: DocumentHandle): HandleInternals {
  const internals = findInternals(handle)
  if (internals === undefined) {
    throw new Error('This project handle was not opened by the session layer.')
  }
  return internals
}
