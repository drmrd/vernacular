import { ruleBreaksOf } from '../../core'
import type { DocumentStore, ProjectLockHold, ProjectSnapshots, SaveReport } from '../../storage'
import {
  type Autosave,
  type AutosaveStatus,
  createAutosave,
  type RecoveryCopyOutcome,
} from '../autosave/create-autosave'
import { createEditorSession, type EditorSession } from '../editor-session/editor-session'
import { callGuarded } from '../guarded-call'
import { registerHandle } from './handle-internals'
import {
  createHandleNotices,
  type HandleNotices,
  raiseOpenNotices,
  reportNoticesTo,
} from './handle-notices'
import type { RecordKeeper } from './handle-record'
import { createSavePath } from './handle-save-path'
import { createStoredFlag, type StoredFlag } from './handle-stored'
import type { DocumentHandle, OpenRequest, SaveStatus } from './handle-types'
import { openedFromSecondFile, type OpenedProject } from './read-for-open'
import { refuseEditsAfterClose } from './refuse-edits-after-close'
import { markSession } from './session-mark'

/** What an open found, from which a handle is built. */
export interface DocumentHandleParts {
  readonly request: OpenRequest
  readonly store: DocumentStore
  /** The version of the application, which an export of the handle writes into its archive. */
  readonly build: string
  readonly hold: ProjectLockHold
  readonly opened: OpenedProject
  /** A session built ahead on the opened project; when absent, the handle builds its own. */
  readonly session?: EditorSession
  /**
   * The snapshots of the request's id on the store. After a restore, the closed old handle and the
   * new handle share one snapshots object, so the app keeps one recovery prompt across the restore.
   * That object tracks whether the session of the newest handle leaves its snapshots: each handle
   * built on it rebinds that answer to its own autosave.
   */
  readonly snapshots: ProjectSnapshots
  /** True: the autosave writes no recovery snapshot and removes none. `snapshots` is unchanged. */
  readonly leaveSnapshots?: boolean
  /** True: the open moved a recovery copy that cannot be read to the backups; the handle says so. */
  readonly recoveryCopyKept?: boolean
  /** The record writes of the project; a restore passes on those of the handle before it. */
  readonly records: RecordKeeper
  /**
   * True when the store held the project at the open; a restore passes on the answer of the handle
   * before it. Absent means false.
   */
  readonly stored?: boolean
}

interface SaveStatusCell {
  get(): SaveStatus
  set(reported: AutosaveStatus): void
  noteFileWritten(isSecondFile: boolean): void
  recoveryCopyMissing(): boolean
  noteRecoveryCopy(outcome: RecoveryCopyOutcome): void
  subscribe(listener: () => void): () => void
}

function savedStatus(durable: boolean, inSecondFile: boolean): SaveStatus {
  if (!durable) {
    return 'tab-only'
  }
  return inSecondFile ? 'second-file' : 'saved'
}

interface ChangeListeners {
  tell(): void
  subscribe(listener: () => void): () => void
}

/** Listeners that hear of each change. One that throws goes to console.error. */
function createChangeListeners(): ChangeListeners {
  const listeners = new Set<() => void>()
  return {
    tell() {
      for (const listener of [...listeners]) {
        callGuarded(listener)
      }
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

/**
 * The save status and whether the recovery copy is missing. It tells its listeners of each new
 * value of the two and of no repeated one. On a store that does not outlive the tab, a write that
 * the autosave reports as saved reads as tab-only; in a durable store it reads as second-file while
 * the file last read or written is the second file.
 */
function createSaveStatusCell(durable: boolean, startsInSecondFile: boolean): SaveStatusCell {
  let status: SaveStatus = 'idle'
  let inSecondFile = startsInSecondFile
  let copyMissing = false
  const listeners = createChangeListeners()
  return {
    get: () => status,
    noteFileWritten(isSecondFile) {
      inSecondFile = isSecondFile
    },
    set(reported) {
      const next = reported === 'saved' ? savedStatus(durable, inSecondFile) : reported
      if (next === status) {
        return
      }
      status = next
      listeners.tell()
    },
    recoveryCopyMissing: () => copyMissing,
    noteRecoveryCopy(outcome) {
      const next = outcome === 'missing'
      if (next === copyMissing) {
        return
      }
      copyMissing = next
      listeners.tell()
    },
    subscribe: listeners.subscribe,
  }
}

/**
 * What the autosave of a handle tells: each status, what each store save found, and what became of
 * each recovery copy.
 */
interface WriteListeners {
  onStatusChange(next: AutosaveStatus): void
  onReport(report: SaveReport): void
  onRecoveryCopy(outcome: RecoveryCopyOutcome): void
}

/** What the listeners of the writes of a handle report to. */
interface WriteListenerParts {
  readonly session: EditorSession
  readonly status: SaveStatusCell
  readonly notices: HandleNotices
  readonly records: RecordKeeper
  readonly storedFlag: StoredFlag
}

/**
 * Sets each status, and once a write reported saved, asks for the record of the session's project:
 * no change arrived since that write started, so it is the stored project. The session is marked,
 * so the keeper makes no record once a later change arrives. A store save always reports before
 * its write reports saved, so the last report is that of the write.
 */
function listenToWrites(parts: WriteListenerParts): WriteListeners {
  const { session, status, notices, records, storedFlag } = parts
  const reportNotices = reportNoticesTo(notices)
  let lastReport: SaveReport | undefined
  return {
    onReport(report) {
      lastReport = report
      status.noteFileWritten(report.secondFile !== undefined)
      reportNotices(report)
      records.askToKeepStorage()
    },
    onRecoveryCopy: status.noteRecoveryCopy,
    onStatusChange(next) {
      // The mark is taken before the status listeners run, so an edit that one of them makes
      // keeps the record from being made.
      const stored = next === 'saved' ? markSession(session) : undefined
      storedFlag.noteStatus(next)
      status.set(next)
      if (stored !== undefined && lastReport !== undefined) {
        records.saved(stored, lastReport)
      }
    },
  }
}

/** The autosave of a handle, which leaves the recovery snapshots alone when the parts say so. */
function createHandleAutosave(
  parts: DocumentHandleParts,
  session: EditorSession,
  writes: WriteListeners,
): Autosave {
  const autosave = createAutosave({
    session,
    store: parts.store,
    projectId: parts.request.id,
    snapshots: parts.snapshots,
    ...writes,
  })
  if (parts.leaveSnapshots === true) {
    autosave.leaveSnapshots()
  }
  return autosave
}

/**
 * Whether the handle that holds these snapshots leaves them alone. A restored handle reuses the
 * snapshots object of the handle before it, so the answer passes to the restored handle.
 */
const leaveAnswerOfSnapshots = new WeakMap<ProjectSnapshots, { leaves: () => boolean }>()

/**
 * The snapshots as the handle offers them: a handle that leaves its snapshots discards only the
 * recovered copies, so that a rolling snapshot it could not set aside stays for the next start.
 */
function snapshotsOfHandle(snapshots: ProjectSnapshots, autosave: Autosave): ProjectSnapshots {
  const reused = leaveAnswerOfSnapshots.get(snapshots)
  if (reused !== undefined) {
    reused.leaves = autosave.leavesSnapshots
    return snapshots
  }
  const answer = { leaves: autosave.leavesSnapshots }
  const guarded: ProjectSnapshots = {
    ...snapshots,
    discardRecoveredCopy: () =>
      answer.leaves() ? snapshots.removeRecoveredCopy() : snapshots.discardRecoveredCopy(),
  }
  leaveAnswerOfSnapshots.set(guarded, answer)
  return guarded
}

/**
 * Builds the handle of an opened project: its session, its autosave, its status, its notices, and
 * its save, flush, and close. It records the store and the hand-over of the handle in the internal
 * lookup of the session layer, so that the handle keeps only its public members.
 */
export function createDocumentHandle(parts: DocumentHandleParts): DocumentHandle {
  const { request, store, hold, opened, records } = parts
  const session = parts.session ?? createEditorSession(opened.project)
  const status = createSaveStatusCell(store.durable, openedFromSecondFile(opened))
  const notices = createHandleNotices()
  const ruleBreaks = ruleBreaksOf(opened.project)
  raiseOpenNotices(notices, opened, { recoveryCopyKept: parts.recoveryCopyKept, ruleBreaks })
  const storedFlag = createStoredFlag(parts.stored ?? false)
  const writes = listenToWrites({ session, status, notices, records, storedFlag })
  const autosave = createHandleAutosave(parts, session, writes)
  const savePath = createSavePath({ autosave, hold, records, session })
  refuseEditsAfterClose(session, savePath.isClosed, notices)
  const handle: DocumentHandle = {
    id: request.id,
    location: request.location,
    durable: store.durable,
    session,
    snapshots: snapshotsOfHandle(parts.snapshots, autosave),
    ruleBreaks,
    saveStatus: status.get,
    recoveryCopyMissing: status.recoveryCopyMissing,
    subscribe: status.subscribe,
    onNotice: notices.onNotice,
    save: savePath.save,
    flush: savePath.flush,
    close: savePath.close,
  }
  registerHandle(handle, {
    request,
    store,
    build: parts.build,
    records,
    handOver: savePath.handOver,
    endWithoutSaving: savePath.endWithoutSaving,
    leaveSnapshots: autosave.leaveSnapshots,
    leavesSnapshots: autosave.leavesSnapshots,
    stored: storedFlag.get,
  })
  return handle
}
