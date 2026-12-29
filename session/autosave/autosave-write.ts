import type { Project } from '../../core'
import { committedSnapshot } from '../editor-session/committed-snapshot'
import { callGuarded, callGuardedAsync } from '../guarded-call'
import type {
  AutosaveConfig,
  AutosaveStatus,
  RecoveryCopyOutcome,
  SnapshotWriter,
} from './create-autosave'
import type { TrackedWriteQueue } from './tracked-write-queue'

const noop = (): void => {}

/** The message of the error that a write that would start after dispose gives instead of saving. */
const AUTOSAVE_DISPOSED_MESSAGE = 'Autosave has stopped, so nothing was saved.'

/** What autosave knows of the changes of its session and of its writes. */
export interface WriteProgress {
  /** How many changes the session has made since autosave started. */
  changes: number
  /** The count of changes when the last write that succeeded started. */
  storedChanges: number
  /** The count of changes when the running write started; undefined when none runs. */
  runningFrom: number | undefined
  /** True when the last write that ended failed; false once a later write succeeds. */
  lastWriteFailed: boolean
  /** True once autosave is disposed. */
  disposed: boolean
  /** True once the autosave must write no recovery snapshot and remove none. */
  leavesSnapshots: boolean
}

/** Progress with no change and no write. */
export function createWriteProgress(): WriteProgress {
  return {
    changes: 0,
    storedChanges: 0,
    runningFrom: undefined,
    lastWriteFailed: false,
    disposed: false,
    leavesSnapshots: false,
  }
}

/**
 * True when no running write started after the last change, and either a change is not stored or
 * the last write that ended failed: after a failed write something may be unsaved, also when no
 * change was made.
 */
export function needsWrite(progress: WriteProgress): boolean {
  if (progress.runningFrom === progress.changes) {
    return false
  }
  return progress.changes !== progress.storedChanges || progress.lastWriteFailed
}

/** Makes every later write of the autosave save the project and touch no recovery snapshot. */
export function leaveSnapshots(progress: WriteProgress): void {
  progress.leavesSnapshots = true
}

/** Saves the project, then gives what the save found to the report callback, guarded. */
async function saveAndReport(config: AutosaveConfig, project: Project): Promise<void> {
  const report = await config.store.save(config.projectId, project)
  const { onReport } = config
  callGuarded(() => onReport?.(report))
}

/** Known by its name, because some environments give a DOMException that is not an Error. */
function isLackOfRoom(error: unknown): boolean {
  return (error as { name?: unknown } | undefined)?.name === 'QuotaExceededError'
}

/**
 * Saves the project. When the save lacks room, it frees the spare recovery files and saves once
 * more. An autosave that leaves its snapshots frees the session-start snapshot only.
 */
async function saveWithinRoom(
  config: AutosaveConfig,
  progress: WriteProgress,
  project: Project,
): Promise<void> {
  try {
    await saveAndReport(config, project)
  } catch (error) {
    const { snapshots } = config
    if (snapshots === undefined || !isLackOfRoom(error)) {
      throw error
    }
    await callGuardedAsync(() =>
      progress.leavesSnapshots ? snapshots.releaseSessionStart() : snapshots.releaseSpareCopies(),
    )
    await saveAndReport(config, project)
  }
}

/**
 * Writes an unsaved change now, or waits for the writes that run or wait. It asks for a write only
 * when a change is unsaved or the last write failed, and no running write started after the last
 * change; a write that already waits is the one the queue gives. It rejects with the error of the
 * last write, and at once after dispose.
 */
export function flushWrites(queue: TrackedWriteQueue, progress: WriteProgress): Promise<void> {
  if (progress.disposed) {
    return Promise.reject(new Error(AUTOSAVE_DISPOSED_MESSAGE))
  }
  if (needsWrite(progress)) {
    return queue.request()
  }
  return queue.latest() ?? Promise.resolve()
}

/**
 * Writes the recovery snapshot and says whether it was written. An error goes to console.error, so
 * that the save still runs.
 */
async function writeAhead(snapshots: SnapshotWriter, project: Project): Promise<boolean> {
  try {
    await snapshots.writeSnapshot(project)
    return true
  } catch (error) {
    console.error(error)
    return false
  }
}

/** Gives the outcome of the recovery copy to its callback, guarded. */
function reportRecoveryCopy(config: AutosaveConfig, outcome: RecoveryCopyOutcome): void {
  const { onRecoveryCopy } = config
  callGuarded(() => onRecoveryCopy?.(outcome))
}

/**
 * Writes ahead to a snapshot when snapshots are set and not left, saves, then prunes. The save runs
 * also when the snapshot cannot be written. The prune is skipped then, so an older snapshot stays
 * until a write has stored both its own snapshot and the project. It is also skipped when the
 * handle left its snapshots while the write ran, so a write that started before the leave cannot
 * remove a recovery copy that was kept. A prune that rejects goes to console.error and does not
 * fail the write, because the project is stored by then; the next write that prunes tries again.
 * It reports a written snapshot before the save, and a missing one only once the save resolved.
 */
async function storeProject(
  config: AutosaveConfig,
  progress: WriteProgress,
  project: Project,
): Promise<void> {
  const snapshots = progress.leavesSnapshots ? undefined : config.snapshots
  if (snapshots === undefined) {
    await saveWithinRoom(config, progress, project)
    return
  }
  // A crash during the save still finds the edit in the snapshot that was written. The prune runs
  // only after the save resolved, so a failed save leaves the snapshot.
  const written = await writeAhead(snapshots, project)
  if (written) {
    reportRecoveryCopy(config, 'written')
  }
  await saveWithinRoom(config, progress, project)
  if (progress.leavesSnapshots) {
    return
  }
  if (!written) {
    reportRecoveryCopy(config, 'missing')
    return
  }
  await callGuardedAsync(() => snapshots.prune())
}

/**
 * The status callback of the config, guarded: a throw goes to console.error and changes nothing
 * for the edit or the write that reported.
 */
export function createStatusReporter(config: AutosaveConfig): (status: AutosaveStatus) => void {
  const report = config.onStatusChange ?? noop
  return (status) => {
    callGuarded(() => report(status))
  }
}

/**
 * Copies the project and reads the count of changes, then stores the copy. Gives the count of
 * changes read at the start.
 */
async function startAndStore(config: AutosaveConfig, progress: WriteProgress): Promise<number> {
  const project = committedSnapshot(config.session)
  const startedFrom = progress.changes
  progress.runningFrom = startedFrom
  try {
    await storeProject(config, progress, project)
  } finally {
    progress.runningFrom = undefined
  }
  return startedFrom
}

/**
 * The write that the queue of an autosave runs. It copies the project and reads the count of changes
 * when it starts, before it yields, so a write that waited stores the later state, and a change made
 * while it runs does not reach it. A write that fails for any reason marks the last write as failed,
 * reports error, and rejects with its own error; a write that succeeds clears that mark. After
 * dispose it saves nothing and reports nothing. A callback that throws goes to console.error and
 * never changes the outcome of the write.
 */
export function createAutosaveWrite(
  config: AutosaveConfig,
  progress: WriteProgress,
): () => Promise<void> {
  const report = createStatusReporter(config)
  return async () => {
    if (progress.disposed) {
      throw new Error(AUTOSAVE_DISPOSED_MESSAGE)
    }
    let startedFrom: number
    try {
      startedFrom = await startAndStore(config, progress)
    } catch (error) {
      progress.lastWriteFailed = true
      report('error')
      throw error
    }
    progress.storedChanges = startedFrom
    progress.lastWriteFailed = false
    if (progress.changes === startedFrom) {
      report('saved')
    }
  }
}
