import type { Project } from '../../core'
import type { ProjectStore, SaveReport } from '../../storage'
import type { EditorSession } from '../editor-session/editor-session'
import {
  createAutosaveWrite,
  createStatusReporter,
  createWriteProgress,
  flushWrites,
  leaveSnapshots,
  needsWrite,
} from './autosave-write'
import { createTrackedWriteQueue } from './tracked-write-queue'

export type AutosaveStatus = 'idle' | 'pending' | 'saved' | 'error'

export const DEFAULT_AUTOSAVE_DELAY_MS = 500

const noop = (): void => {}

/**
 * Writes a rolling autosave snapshot (the SnapshotStore write side). An error it throws or a promise
 * it rejects goes to console.error; the save of the project still runs.
 */
export interface SnapshotWriter {
  writeSnapshot(project: Project): Promise<void>
}

/** Prunes autosave snapshots after a save that worked (the SnapshotStore prune side). */
export interface SnapshotPruner {
  prune(): Promise<void>
}

/** Frees room for a save that lacks it (the SnapshotStore release side). */
export interface SnapshotRoom {
  /** Removes the recovery files that protect nothing newer. */
  releaseSpareCopies(): Promise<void>
  /** Removes the session-start snapshot only. */
  releaseSessionStart(): Promise<void>
}

export interface AutosaveOptions {
  delayMs?: number
  onStatusChange?: (status: AutosaveStatus) => void
}

/** What became of the recovery copy of a write. */
export type RecoveryCopyOutcome = 'written' | 'missing'

export interface AutosaveConfig extends AutosaveOptions {
  session: EditorSession
  store: ProjectStore
  projectId: string
  snapshots?: SnapshotWriter & SnapshotPruner & SnapshotRoom
  /** Called each time a store save resolves, with what the save found. */
  onReport?: (report: SaveReport) => void
  /**
   * Called with 'written' as soon as a snapshot is written, and with 'missing' when a store save
   * resolves whose snapshot could not be written. Not called when both fail, and never by an
   * autosave without snapshots or one that leaves them.
   */
  onRecoveryCopy?: (outcome: RecoveryCopyOutcome) => void
}

/** A write stores the project also when its recovery snapshot cannot be written. */
export interface Autosave {
  /** Cancels the wait and asks for a write now, also when nothing changed. Resolves when a write
   *  that started after this call has ended, and rejects with that write's error. */
  save(): Promise<void>
  /** Cancels the wait. Asks for a write only when a change is unsaved or the last write failed,
   *  no running write started after the last change, and no write waits. Resolves when the
   *  writes that run or wait have ended, and rejects with the error of the last of them. With
   *  nothing unsaved, no failed write, and no write, it resolves at once and calls no store
   *  method. It rejects after dispose. */
  flush(): Promise<void>
  /** True when a write is needed, or when a write of this autosave runs or waits in its queue,
   *  whoever asked for it. */
  hasWorkLeft(): boolean
  /** From now on, every write saves the project and writes or removes no recovery snapshot. */
  leaveSnapshots(): void
  /** True once `leaveSnapshots` was called. */
  leavesSnapshots(): boolean
  /** Ends the session subscription and the wait. A write that waits never starts. */
  dispose(): void
}

/** Calls the listener after each change to the committed project: a step of a transaction is not saved. */
function subscribeToCommitted(session: EditorSession, listener: () => void): () => void {
  return session.subscribe((change) => {
    if (change.committed !== null) listener()
  })
}

/**
 * Stores the project of the session a moment after each change. Every write, of the timer, of
 * `save()`, or of `flush()`, goes through one queue, so two saves never run together and the last
 * state wins.
 */
export function createAutosave(config: AutosaveConfig): Autosave {
  const report = createStatusReporter(config)
  const progress = createWriteProgress()
  const queue = createTrackedWriteQueue(createAutosaveWrite(config, progress))
  let timer: ReturnType<typeof setTimeout> | undefined

  const cancelWait = (): void => {
    clearTimeout(timer)
    timer = undefined
  }

  const writeWhenUnwritten = (): void => {
    timer = undefined
    if (needsWrite(progress)) {
      // Nobody awaits this write. A failed write has reported its status, and a write dropped
      // after dispose is silent on purpose. A callback that throws has gone to console.error.
      queue.request().catch(noop)
    }
  }

  const unsubscribe = subscribeToCommitted(config.session, () => {
    progress.changes += 1
    report('pending')
    cancelWait()
    timer = setTimeout(writeWhenUnwritten, config.delayMs ?? DEFAULT_AUTOSAVE_DELAY_MS)
  })

  return {
    save() {
      cancelWait()
      return queue.request()
    },
    flush() {
      cancelWait()
      return flushWrites(queue, progress)
    },
    hasWorkLeft: () => needsWrite(progress) || queue.latest() !== undefined,
    leaveSnapshots: () => leaveSnapshots(progress),
    leavesSnapshots: () => progress.leavesSnapshots,
    dispose() {
      progress.disposed = true
      unsubscribe()
      cancelWait()
    },
  }
}
