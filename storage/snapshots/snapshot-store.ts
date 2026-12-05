import { decodeDocument } from '../../core'
import type { CodecOptions, DecodeResult, Project } from '../../core'
import type { DirectoryPort } from '../fs/directory-port'
import { encodeForWrite, openDecodedDocument } from '../documents/open-decoded'
import {
  isRecoveredCopyName,
  readNewestRecoveredCopy,
  recoveredCopiesNewestFirst,
  removeAnsweredRecoveredCopy,
  writeRecoveredCopy,
} from './recovered-copy'
import { setAsideRefusedSnapshots } from './set-aside-refused'

/**
 * The directory of recovery snapshots, a sidecar of the document. An export and an import leave
 * it out; only the unchecked copy of a project that did not open carries it.
 */
export const AUTOSAVE_DIRECTORY = '.house-autosave'
/** The session-start snapshot's file name, which a listing of the directory also needs. */
export const SESSION_START_FILE = 'session-start.json'
const SNAPSHOT_PREFIX = 'snapshot-'
const SNAPSHOT_SUFFIX = '.json'
const DEFAULT_MAX_SNAPSHOTS = 5

/** The timestamp in a rolling snapshot's name, or undefined for any other name. */
export function snapshotTimestampOf(name: string): number | undefined {
  if (!name.startsWith(SNAPSHOT_PREFIX) || !name.endsWith(SNAPSHOT_SUFFIX)) {
    return undefined
  }
  const timestamp = Number(name.slice(SNAPSHOT_PREFIX.length, name.length - SNAPSHOT_SUFFIX.length))
  return Number.isFinite(timestamp) ? timestamp : undefined
}

export interface SnapshotStoreOptions {
  /** Rolling snapshots kept besides the session-start snapshot. Default 5. */
  maxSnapshots?: number
  /** Injected for deterministic snapshot timestamps. Default Date.now. */
  now?: () => number
  /** Handed to the codec on every write and read of a snapshot. */
  codec?: CodecOptions
}

/**
 * Writes crash-recovery snapshots into a sidecar autosave directory: one
 * session-start snapshot plus a capped, rolling series of timestamped snapshots.
 */
export class SnapshotStore {
  private readonly maxSnapshots: number
  private readonly now: () => number
  private readonly codec: CodecOptions

  constructor(
    private readonly directory: DirectoryPort,
    options?: SnapshotStoreOptions,
  ) {
    this.maxSnapshots = options?.maxSnapshots ?? DEFAULT_MAX_SNAPSHOTS
    this.now = options?.now ?? Date.now
    this.codec = options?.codec ?? {}
  }

  async writeSnapshot(project: Project): Promise<void> {
    const bytes = encodeForWrite(project, undefined, this.codec)
    await this.ensureSessionStart(bytes)
    await this.directory.writeFile(
      `${AUTOSAVE_DIRECTORY}/${SNAPSHOT_PREFIX}${this.now()}${SNAPSHOT_SUFFIX}`,
      bytes,
    )
    await this.pruneOldestRollingSnapshots()
  }

  private async ensureSessionStart(bytes: Uint8Array): Promise<void> {
    const names = await this.directory.list(AUTOSAVE_DIRECTORY)
    if (!names.includes(SESSION_START_FILE)) {
      await this.directory.writeFile(`${AUTOSAVE_DIRECTORY}/${SESSION_START_FILE}`, bytes)
    }
  }

  async isRecoverable(): Promise<boolean> {
    return (
      (await this.rollingSnapshotNames()).length > 0 ||
      (await readNewestRecoveredCopy(this.directory, AUTOSAVE_DIRECTORY)) !== undefined
    )
  }

  /**
   * Whether a recovered copy or a rolling snapshot with a timestamp decodes. It reads the recovered
   * copies first, newest first, then the snapshots, and stops at the first that decodes. A read
   * that rejects rejects the call: it says nothing about the bytes.
   */
  async hasRestorableCopy(): Promise<boolean> {
    for await (const copy of recoveredCopiesNewestFirst(this.directory, AUTOSAVE_DIRECTORY)) {
      if (decodeDocument(copy.bytes, this.codec).ok) {
        return true
      }
    }
    for (const name of await this.rollingNamesNewestFirst()) {
      const bytes = await this.directory.readFile(`${AUTOSAVE_DIRECTORY}/${name}`)
      if (bytes?.length && decodeDocument(bytes, this.codec).ok) {
        return true
      }
    }
    return false
  }

  /**
   * The timestamp of the newest rolling snapshot or recovered copy, or undefined when none. Only a
   * snapshot name with a timestamp gives a rolling time. A recovered copy that cannot be read
   * counts as absent while a rolling snapshot gives the time; with no rolling time, the read
   * failure rejects.
   */
  async newestSnapshotTime(): Promise<number | undefined> {
    const [newest] = this.newestFirst(await this.rollingSnapshotNames())
    const rollingTime = newest === undefined ? undefined : this.timestampOf(newest)
    const recovered = await readNewestRecoveredCopy(this.directory, AUTOSAVE_DIRECTORY).catch(
      (error: unknown): undefined => {
        if (rollingTime === undefined) throw error
      },
    )
    const times = [rollingTime, recovered?.timestamp]
    const present = times.filter((time): time is number => time !== undefined)
    return present.length === 0 ? undefined : Math.max(...present)
  }

  async restore(): Promise<Project | undefined> {
    const bytes = await this.bytesToRestore()
    // A snapshot is a stored project document, so read it the way a project load does: through the
    // codec, which migrates an older snapshot forward rather than trusting its raw shape.
    return bytes === undefined ? undefined : openDecodedDocument(bytes, this.codec).project
  }

  /** The codec's verdict on what restore reads, or undefined when there is nothing to read. */
  async restoreDecoded(): Promise<DecodeResult | undefined> {
    const bytes = await this.bytesToRestore()
    return bytes === undefined ? undefined : decodeDocument(bytes, this.codec)
  }

  /**
   * Moves each rolling snapshot or recovered copy that does not decode to the backups; resolves
   * with the count.
   */
  async setAsideRefused(): Promise<number> {
    const names = await this.directory.list(AUTOSAVE_DIRECTORY)
    return setAsideRefusedSnapshots(
      this.directory,
      this.codec,
      names
        .filter((name) => this.isRollingSnapshotFile(name) || isRecoveredCopyName(name))
        .map((name) => `${AUTOSAVE_DIRECTORY}/${name}`),
    )
  }

  /** Copies the newest rolling snapshot to a recovered copy, which prune and the cap leave. */
  async setAsideRecoveredCopy(): Promise<void> {
    const [newest] = await this.rollingNamesNewestFirst()
    if (newest !== undefined) {
      await writeRecoveredCopy(this.directory, AUTOSAVE_DIRECTORY, {
        path: `${AUTOSAVE_DIRECTORY}/${newest}`,
        timestamp: this.timestampOf(newest),
      })
    }
  }

  /**
   * Removes the newest recovered copy that is not empty, after it moves every earlier non-empty one
   * to the backups.
   */
  async removeRecoveredCopy(): Promise<void> {
    await removeAnsweredRecoveredCopy(this.directory, AUTOSAVE_DIRECTORY)
  }

  /**
   * Removes the recovered copy that was offered, as removeRecoveredCopy does, and then the
   * session-start snapshot and each rolling snapshot that is not newer than that copy. A newer one
   * is a crash copy that could not be set aside or the snapshot of a running write, so it stays for
   * the next start or the next save. With no recovered copy, every snapshot goes, as prune does.
   */
  async discardRecoveredCopy(): Promise<void> {
    const answered = await readNewestRecoveredCopy(this.directory, AUTOSAVE_DIRECTORY)
    await this.removeRecoveredCopy()
    const newestRemoved = answered?.timestamp ?? Number.POSITIVE_INFINITY
    const names = await this.directory.list(AUTOSAVE_DIRECTORY)
    const isNewer = (name: string): boolean =>
      this.isRollingSnapshotFile(name) && this.timestampOf(name) > newestRemoved
    for (const name of names.filter((candidate) => this.isSnapshotFile(candidate))) {
      if (!isNewer(name)) {
        await this.directory.removeFile(`${AUTOSAVE_DIRECTORY}/${name}`)
      }
    }
  }

  /** The recovered copy comes before every rolling snapshot, even a newer one. */
  private async bytesToRestore(): Promise<Uint8Array | undefined> {
    const recovered = await readNewestRecoveredCopy(this.directory, AUTOSAVE_DIRECTORY)
    if (recovered !== undefined) {
      return recovered.bytes
    }
    const [newest] = await this.rollingNamesNewestFirst()
    return newest === undefined
      ? undefined
      : this.directory.readFile(`${AUTOSAVE_DIRECTORY}/${newest}`)
  }

  /**
   * Deletes the files this store wrote, including the session-start snapshot. This is the full
   * clear performed on an explicit save, distinct from the internal rolling-cap prune. Any other
   * file in the autosave directory, such as a backup an earlier build left there, stays.
   */
  async prune(): Promise<void> {
    const names = await this.directory.list(AUTOSAVE_DIRECTORY)
    for (const name of names.filter((candidate) => this.isSnapshotFile(candidate))) {
      await this.directory.removeFile(`${AUTOSAVE_DIRECTORY}/${name}`)
    }
  }

  /**
   * Whether prune deletes the file: the session-start snapshot or a rolling snapshot file.
   */
  private isSnapshotFile(name: string): boolean {
    return name === SESSION_START_FILE || this.isRollingSnapshotFile(name)
  }

  /**
   * Whether the name has the exact form `snapshot-<anything>.json`, so that a foreign file such as
   * `snapshot-notes.txt` is neither pruned nor set aside.
   */
  private isRollingSnapshotFile(name: string): boolean {
    return name.startsWith(SNAPSHOT_PREFIX) && name.endsWith(SNAPSHOT_SUFFIX)
  }

  /**
   * The names with the snapshot prefix. isRecoverable uses this wide rule; newestSnapshotTime,
   * restore, and prune narrow it to names with a timestamp.
   */
  private async rollingSnapshotNames(): Promise<string[]> {
    const names = await this.directory.list(AUTOSAVE_DIRECTORY)
    return names.filter((name) => name.startsWith(SNAPSHOT_PREFIX))
  }

  /**
   * Well-formed rolling snapshot names sorted newest first. Foreign or stale files whose
   * timestamp is not a finite number are excluded so they never affect sort, prune, or
   * newest-snapshot selection.
   */
  private async rollingNamesNewestFirst(): Promise<string[]> {
    return this.newestFirst(await this.rollingSnapshotNames())
  }

  private newestFirst(names: string[]): string[] {
    return names
      .filter((name) => Number.isFinite(this.timestampOf(name)))
      .sort((left, right) => this.timestampOf(right) - this.timestampOf(left))
  }

  private async pruneOldestRollingSnapshots(): Promise<void> {
    // The new snapshot is already written, and removing old ones is housekeeping. A fault in the
    // listing or in a removal must not fail the write: a document save and a close follow every
    // snapshot write. The pass logs once, with the first error, however many removals fail.
    let firstError: unknown
    let failureCount = 0
    try {
      const ordered = await this.rollingNamesNewestFirst()
      for (const name of ordered.slice(this.maxSnapshots)) {
        try {
          await this.directory.removeFile(`${AUTOSAVE_DIRECTORY}/${name}`)
        } catch (error) {
          failureCount += 1
          firstError ??= error
        }
      }
    } catch (error) {
      failureCount += 1
      firstError ??= error
    }
    if (failureCount > 0) {
      console.error(`${failureCount} step(s) of the old snapshot cleanup failed`, firstError)
    }
  }

  private timestampOf(name: string): number {
    return Number(name.slice(SNAPSHOT_PREFIX.length, name.length - SNAPSHOT_SUFFIX.length))
  }
}
