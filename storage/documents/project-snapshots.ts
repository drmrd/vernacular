import type { CodecOptions, DecodeResult, Project } from '../../core'
import type { DirectoryPort } from '../fs/directory-port'
import { SnapshotStore } from '../snapshots/snapshot-store'

/** The recovery snapshots of one project, with the codec in front of the snapshot store. */
export interface ProjectSnapshots {
  /** Encodes the project through the codec and writes it as the newest snapshot. */
  writeSnapshot(project: Project): Promise<void>
  /** Removes the snapshot files and nothing else. */
  prune(): Promise<void>
  /**
   * Makes room for a save: removes the snapshot files except the newest snapshot and the last one
   * written here. The newest goes too when a recovered copy repeats it, unless it was written here
   * last. Rejects with the first error after it tried every removal.
   */
  releaseSpareCopies(): Promise<void>
  /**
   * Holds room for a later save: writes the project as the session-start snapshot when no such file
   * with bytes is there, and resolves with whether this call wrote it.
   */
  reserveSessionStart(project: Project): Promise<boolean>
  /** Removes the session-start snapshot and nothing else. */
  releaseSessionStart(): Promise<void>
  isRecoverable(): Promise<boolean>
  /** Whether a recovered copy or a rolling snapshot decodes. Rejects when a read rejects. */
  hasRestorableCopy(): Promise<boolean>
  /** The timestamp of the copy restore brings back, or undefined when none. */
  restorableCopyTime(): Promise<number | undefined>
  /**
   * The codec's verdict on the recovered copy, or else the newest rolling snapshot; undefined when
   * neither exists.
   */
  restore(): Promise<DecodeResult | undefined>
  /**
   * Moves each rolling snapshot or recovered copy that does not decode to the backups; resolves
   * with the count.
   */
  setAsideRefused(): Promise<number>
  /** Copies the newest rolling snapshot to a recovered copy, which prune leaves. */
  setAsideRecoveredCopy(): Promise<void>
  /**
   * Removes the newest recovered copy that is not empty, after moving the other non-empty ones to
   * the backups. A move that fails rejects and keeps both that copy and the newest one.
   */
  removeRecoveredCopy(): Promise<void>
  /**
   * Removes the recovered copy that was offered and then the snapshots that are not newer than it;
   * with no recovered copy, every snapshot.
   */
  discardRecoveredCopy(): Promise<void>
}

/**
 * The snapshots of the project whose directory is `directory`. The snapshot store encodes and
 * decodes through the codec itself; this wrapper hands what restore reads back as the codec's
 * verdict, the shape that the document store gives for a document.
 */
export function createProjectSnapshots(
  directory: DirectoryPort,
  options?: CodecOptions,
): ProjectSnapshots {
  const store = new SnapshotStore(directory, options === undefined ? {} : { codec: options })
  return {
    writeSnapshot: (project) => store.writeSnapshot(project),
    prune: () => store.prune(),
    releaseSpareCopies: () => store.releaseSpareCopies(),
    reserveSessionStart: (project) => store.reserveSessionStart(project),
    releaseSessionStart: () => store.releaseSessionStart(),
    isRecoverable: () => store.isRecoverable(),
    hasRestorableCopy: () => store.hasRestorableCopy(),
    restorableCopyTime: () => store.restorableCopyTime(),
    restore: () => store.restoreDecoded(),
    setAsideRefused: () => store.setAsideRefused(),
    setAsideRecoveredCopy: () => store.setAsideRecoveredCopy(),
    removeRecoveredCopy: () => store.removeRecoveredCopy(),
    discardRecoveredCopy: () => store.discardRecoveredCopy(),
  }
}
