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
import { removeSpareCopies } from './spare-copies'
import { timestampedNameParser } from './timestamped-name'

/**
 * The directory of recovery snapshots, a sidecar of the document. An export and an import leave
 * it out; only the unchecked copy of a project that did not open carries it.
 */
export const AUTOSAVE_DIRECTORY = '.house-autosave'
/** The session-start snapshot's file name, which a listing of the directory also needs. */
export const SESSION_START_FILE = 'session-start.json'
const SESSION_START_PATH = `${AUTOSAVE_DIRECTORY}/${SESSION_START_FILE}`
const SNAPSHOT_PREFIX = 'snapshot-'
const SNAPSHOT_SUFFIX = '.json'
const DEFAULT_MAX_SNAPSHOTS = 5

/** The timestamp in a name of the form `snapshot-<digits>.json`, or undefined for any other. */
export const snapshotTimestampOf = timestampedNameParser(SNAPSHOT_PREFIX, SNAPSHOT_SUFFIX)

/**
 * Whether the name has the shape `snapshot-<anything>.json`, which a rolling snapshot has and a
 * foreign file may share. `snapshot-notes.txt` does not.
 */
function hasSnapshotFileShape(name: string): boolean {
  return name.startsWith(SNAPSHOT_PREFIX) && name.endsWith(SNAPSHOT_SUFFIX)
}

interface RollingSnapshot {
  name: string
  timestamp: number
}

interface RestorableCopy {
  timestamp: number
  readBytes: () => Promise<Uint8Array | undefined>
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
  private lastWrittenSnapshot: string | undefined

  constructor(
    private readonly directory: DirectoryPort,
    options?: SnapshotStoreOptions,
  ) {
    this.maxSnapshots = options?.maxSnapshots ?? DEFAULT_MAX_SNAPSHOTS
    this.now = options?.now ?? Date.now
    this.codec = options?.codec ?? {}
  }

  /**
   * A session-start snapshot made by a call that then fails would hold the room the save needs.
   * One from an earlier write is an older copy and stays.
   */
  async writeSnapshot(project: Project): Promise<void> {
    const bytes = encodeForWrite(project, undefined, this.codec)
    const wroteSessionStart = await this.ensureSessionStart(bytes)
    try {
      await this.writeRollingSnapshot(bytes)
    } catch (error) {
      if (wroteSessionStart) await this.takeBackSessionStart()
      throw error
    }
    await this.pruneOldestRollingSnapshots()
  }

  /** Resolves with whether this call wrote the session-start snapshot. */
  private async ensureSessionStart(bytes: Uint8Array): Promise<boolean> {
    const names = await this.directory.list(AUTOSAVE_DIRECTORY)
    if (names.includes(SESSION_START_FILE)) return false
    await this.directory.writeFile(SESSION_START_PATH, bytes)
    return true
  }

  private async writeRollingSnapshot(bytes: Uint8Array): Promise<void> {
    const name = `${SNAPSHOT_PREFIX}${this.now()}${SNAPSHOT_SUFFIX}`
    await this.directory.writeFile(`${AUTOSAVE_DIRECTORY}/${name}`, bytes)
    this.lastWrittenSnapshot = name
  }

  private async takeBackSessionStart(): Promise<void> {
    // The caller needs the write error, so a removal that also fails is dropped.
    await this.directory.removeFile(SESSION_START_PATH).catch(() => undefined)
  }

  /**
   * Whether a rolling snapshot named `snapshot-<digits>.json` or a recovered copy that is not empty
   * is there. It neither reads nor decodes a rolling snapshot; hasRestorableCopy does.
   */
  async isRecoverable(): Promise<boolean> {
    return (
      (await this.rollingSnapshotsNewestFirst()).length > 0 ||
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
    for (const { name } of await this.rollingSnapshotsNewestFirst()) {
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
    const [newest] = await this.rollingSnapshotsNewestFirst()
    const rollingTime = newest?.timestamp
    const recovered = await readNewestRecoveredCopy(this.directory, AUTOSAVE_DIRECTORY).catch(
      (error: unknown): undefined => {
        if (rollingTime === undefined) throw error
      },
    )
    const times = [rollingTime, recovered?.timestamp]
    const present = times.filter((time): time is number => time !== undefined)
    return present.length === 0 ? undefined : Math.max(...present)
  }

  /**
   * The timestamp of the copy restore brings back: the newest recovered copy before every rolling
   * snapshot, as bytesToRestore chooses; undefined when neither exists.
   */
  async restorableCopyTime(): Promise<number | undefined> {
    return (await this.restorableCopy())?.timestamp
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
        .filter((name) => hasSnapshotFileShape(name) || isRecoveredCopyName(name))
        .map((name) => `${AUTOSAVE_DIRECTORY}/${name}`),
    )
  }

  /** Copies the newest rolling snapshot to a recovered copy, which prune and the cap leave. */
  async setAsideRecoveredCopy(): Promise<void> {
    const [newest] = await this.rollingSnapshotsNewestFirst()
    if (newest !== undefined) {
      await writeRecoveredCopy(this.directory, AUTOSAVE_DIRECTORY, {
        path: `${AUTOSAVE_DIRECTORY}/${newest.name}`,
        timestamp: newest.timestamp,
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
    // A snapshot name with no time is never newer, so discard removes it.
    const isNewer = (name: string): boolean => {
      const time = snapshotTimestampOf(name)
      return time !== undefined && time > newestRemoved
    }
    for (const name of names.filter((candidate) => this.isSnapshotFile(candidate))) {
      if (!isNewer(name)) {
        await this.directory.removeFile(`${AUTOSAVE_DIRECTORY}/${name}`)
      }
    }
  }

  private async bytesToRestore(): Promise<Uint8Array | undefined> {
    return (await this.restorableCopy())?.readBytes()
  }

  /**
   * The copy restore brings back: the recovered copy comes before every rolling snapshot, even a
   * newer one. A rolling snapshot's bytes are read only when asked for.
   */
  private async restorableCopy(): Promise<RestorableCopy | undefined> {
    const recovered = await readNewestRecoveredCopy(this.directory, AUTOSAVE_DIRECTORY)
    if (recovered !== undefined) {
      return { timestamp: recovered.timestamp, readBytes: async () => recovered.bytes }
    }
    const [newest] = await this.rollingSnapshotsNewestFirst()
    return newest === undefined
      ? undefined
      : {
          timestamp: newest.timestamp,
          readBytes: () => this.directory.readFile(`${AUTOSAVE_DIRECTORY}/${newest.name}`),
        }
  }

  /**
   * Deletes the files this store wrote, including the session-start snapshot. This is the full
   * clear performed after a save that worked, distinct from the internal rolling-cap prune. Any other
   * file in the autosave directory, such as a backup an earlier build left there, stays.
   */
  async prune(): Promise<void> {
    const names = await this.directory.list(AUTOSAVE_DIRECTORY)
    for (const name of names.filter((candidate) => this.isSnapshotFile(candidate))) {
      await this.directory.removeFile(`${AUTOSAVE_DIRECTORY}/${name}`)
    }
  }

  /**
   * Makes room for a save. Removes what prune removes, except the newest rolling snapshot and the
   * last one that this store wrote. The newest goes too when a recovered copy of the same time
   * holds the same bytes, unless this store wrote it last. Tries every removal, then rejects with
   * the first error.
   */
  async releaseSpareCopies(): Promise<void> {
    const names = await this.directory.list(AUTOSAVE_DIRECTORY)
    const [newest] = await this.rollingSnapshotsNewestFirst()
    await removeSpareCopies(this.directory, AUTOSAVE_DIRECTORY, {
      names,
      prunable: names.filter((name) => this.isSnapshotFile(name)),
      newest,
      lastWritten: this.lastWrittenSnapshot,
    })
  }

  /**
   * Writes the session-start snapshot when no such file with bytes is there, and resolves with
   * whether this call wrote it. Touches no other file.
   */
  async reserveSessionStart(project: Project): Promise<boolean> {
    if (await this.directory.byteLengthOf(SESSION_START_PATH)) return false
    const bytes = encodeForWrite(project, undefined, this.codec)
    await this.directory.writeFile(SESSION_START_PATH, bytes)
    return true
  }

  /** Removes the session-start snapshot and nothing else. */
  async releaseSessionStart(): Promise<void> {
    await this.directory.removeFile(SESSION_START_PATH)
  }

  /**
   * Whether prune deletes the file: the session-start snapshot, a rolling snapshot, or a foreign
   * file in the shape of one. Discard uses it too, but keeps the files newer than the recovered copy;
   * set-aside does not: it skips the session-start snapshot and adds recovered copies.
   */
  private isSnapshotFile(name: string): boolean {
    return name === SESSION_START_FILE || hasSnapshotFileShape(name)
  }

  /**
   * The rolling snapshots named `snapshot-<digits>.json`, newest first. A file in the wider shape
   * `snapshot-<anything>.json` has no time to order by, so it is left out.
   */
  private async rollingSnapshotsNewestFirst(): Promise<RollingSnapshot[]> {
    const snapshots: RollingSnapshot[] = []
    for (const name of await this.directory.list(AUTOSAVE_DIRECTORY)) {
      const timestamp = snapshotTimestampOf(name)
      if (timestamp !== undefined) snapshots.push({ name, timestamp })
    }
    return snapshots.sort((left, right) => right.timestamp - left.timestamp)
  }

  private async pruneOldestRollingSnapshots(): Promise<void> {
    // The new snapshot is already written, and removing old ones is housekeeping. A fault in the
    // listing or in a removal must not fail the write: the caller would report a recovery copy as
    // missing that was written. The pass logs once, with the first error, however many removals
    // fail.
    let firstError: unknown
    let failureCount = 0
    try {
      const ordered = await this.rollingSnapshotsNewestFirst()
      for (const { name } of ordered.slice(this.maxSnapshots)) {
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
}
