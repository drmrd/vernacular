import type { ProjectLockHold } from '../../storage'
import type { Autosave } from '../autosave/create-autosave'
import type { EditorSession } from '../editor-session/editor-session'
import { callGuardedAsync } from '../guarded-call'
import type { HandOver } from './handle-internals'
import type { RecordKeeper } from './handle-record'
import type { SaveOutcome } from './handle-types'
import { messageOf } from './thrown-failures'

const SAVED: SaveOutcome = { ok: true }

type SaveFailed = Extract<SaveOutcome, { readonly ok: false }>

/** The message of a save or a flush asked of a handle that has closed. */
const CLOSED_OUTCOME: SaveFailed = {
  ok: false,
  message: 'The project is closed, so nothing was saved.',
}

function failedWith(error: unknown): SaveOutcome {
  return { ok: false, message: messageOf(error) }
}

/**
 * Whether a close has work left once it committed the change in progress. The commit and the check
 * run with no wait between them, so a transaction begun while a flush ran is written too.
 */
function hasWorkLeftOnceCommitted(parts: SavePathParts): boolean {
  parts.session.commitChangeInProgress()
  return parts.autosave.hasWorkLeft()
}

/** What a hand-over runs after the last write and before the handle ends. */
type LastStep = () => Promise<void>

interface EndSteps {
  readonly flush: () => Promise<SaveOutcome>
  readonly beforeEnd: LastStep | undefined
  /** Marks the handle closed and stops autosave, with no wait. */
  readonly markClosed: () => void
}

/** Flushes, and flushes again while work is left; resolves with the outcome of the last flush. */
async function flushUntilNoWorkIsLeft(
  parts: SavePathParts,
  flush: EndSteps['flush'],
): Promise<SaveOutcome> {
  let outcome = await flush()
  while (outcome.ok && hasWorkLeftOnceCommitted(parts)) {
    outcome = await flush()
  }
  return outcome
}

/**
 * Flushes while work is left, runs the last step, and marks the handle closed. It starts over when
 * work is left after the step or when a committed change arrived during it, also one that is stored
 * by then: the step saw the project before that change. Each check and what follows it run with no
 * wait between them, because an edit in such a wait would be accepted and never written.
 */
async function writeThenRunLastStep(parts: SavePathParts, steps: EndSteps): Promise<SaveOutcome> {
  const { flush, beforeEnd, markClosed } = steps
  let committedChanges = 0
  const unsubscribe = parts.session.subscribe((change) => {
    if (change.committed !== null) committedChanges += 1
  })
  try {
    let changesBeforeStep: number
    parts.session.commitChangeInProgress()
    do {
      const outcome = await flushUntilNoWorkIsLeft(parts, flush)
      if (!outcome.ok) {
        return outcome
      }
      changesBeforeStep = committedChanges
      const stepped = await runLastStep(beforeEnd)
      if (!stepped.ok) {
        return stepped
      }
    } while (hasWorkLeftOnceCommitted(parts) || committedChanges !== changesBeforeStep)
    markClosed()
    return SAVED
  } finally {
    unsubscribe()
  }
}

async function runLastStep(step: LastStep | undefined): Promise<SaveOutcome> {
  try {
    await step?.()
    return SAVED
  } catch (error) {
    return failedWith(error)
  }
}

/** What a handle saves, flushes, and closes with. */
export interface SavePathParts {
  readonly autosave: Autosave
  readonly hold: ProjectLockHold
  readonly records: RecordKeeper
  readonly session: EditorSession
}

export interface SavePath {
  save(): Promise<SaveOutcome>
  flush(): Promise<SaveOutcome>
  close(): Promise<SaveOutcome>
  handOver(beforeEnd?: LastStep): Promise<HandOver>
  endWithoutSaving(): Promise<HandOver>
  /**
   * True once the handle is closed. Edits sent while the close still flushes are written. A hand-over
   * (snapshot restore, lock hand-off) also sets it, so a stray dispatch to the old session after a
   * hand-over is refused too.
   */
  isClosed(): boolean
}

/** Whether the handle is closed, and the close or the hand-over that runs. */
interface EndState {
  closed: boolean
  ending: Promise<SaveOutcome> | undefined
}

/** Starts the end of a handle, as a close or as a hand-over, and gives that attempt. */
type StartEnding = () => Promise<SaveOutcome>

function closeWith(state: EndState, startEnding: StartEnding): Promise<SaveOutcome> {
  if (state.ending !== undefined) {
    return state.ending
  }
  if (state.closed) {
    return Promise.resolve(SAVED)
  }
  return startEnding()
}

/**
 * Ends the handle as a close does and gives its lock to the caller. A call that overlaps a close or
 * another hand-over shares that attempt and gets no lock, so the lock has one owner at a time.
 */
async function handOverWith(
  state: EndState,
  startEnding: StartEnding,
  hold: ProjectLockHold,
): Promise<HandOver> {
  if (state.ending !== undefined) {
    const shared = await state.ending
    return shared.ok ? CLOSED_OUTCOME : shared
  }
  if (state.closed) {
    return CLOSED_OUTCOME
  }
  const outcome = await startEnding()
  return outcome.ok ? { ok: true, hold } : outcome
}

/** Closes the handle and stops autosave at once, then waits for the write that runs to end. */
async function endUnsaved(state: EndState, autosave: Autosave): Promise<SaveOutcome> {
  state.closed = true
  autosave.dispose()
  // A save asked after the dispose stores nothing and rejects, but only once the running write ends.
  await Promise.allSettled([autosave.save()])
  return SAVED
}

/** What a handle does with its lock at the end of a close and at the end of a hand-over. */
interface LockEnds {
  readonly releaseLock: () => Promise<void>
  readonly keepLock: () => Promise<void>
}

function lockEnds(hold: ProjectLockHold, records: RecordKeeper): LockEnds {
  // The keeper hears of it first: once another handle can take the lock, no record is built here.
  // A hand-over keeps the lock for the restored handle, which shares the keeper: it says nothing.
  return {
    releaseLock: () => {
      records.lockReleased()
      return callGuardedAsync(() => hold.release())
    },
    keepLock: () => Promise.resolve(),
  }
}

/**
 * The save, the flush, the close, and the hand-over of a handle. A close flushes again while
 * autosave has work left: a write is needed, or a write of the handle runs or waits, whoever asked
 * for it, so no store save runs after the lock is freed. Then it marks the handle closed and stops
 * autosave with no wait in between, then waits for the record writes of the handle, at most
 * `RECORD_WAIT_MS`, then tells the keeper and frees the lock. A hand-over does the same, except
 * that it keeps the lock for its caller, does not tell the keeper, and runs the last step that its
 * caller gave before the handle ends. A flush or a last step that fails leaves the handle open, the
 * lock held, and autosave armed. An end without saving is a hand-over that flushes nothing and
 * leaves the wait for the record writes to its caller. A close called while another close runs,
 * also while that close frees the lock, gets the same attempt, so the lock is freed once.
 */
export function createSavePath(parts: SavePathParts): SavePath {
  const { autosave, hold, records } = parts
  const state: EndState = { closed: false, ending: undefined }

  const save = (): Promise<SaveOutcome> =>
    state.closed ? Promise.resolve(CLOSED_OUTCOME) : autosave.save().then(() => SAVED, failedWith)
  const flush = (): Promise<SaveOutcome> =>
    state.closed ? Promise.resolve(CLOSED_OUTCOME) : autosave.flush().then(() => SAVED, failedWith)

  const markClosed = (): void => {
    state.closed = true
    autosave.dispose()
  }
  const endOnce = async (afterEnd: () => Promise<void>, beforeEnd?: LastStep) => {
    const outcome = await writeThenRunLastStep(parts, { flush, beforeEnd, markClosed })
    if (!outcome.ok) {
      return outcome
    }
    await records.settled()
    await afterEnd()
    return SAVED
  }

  const startEnding = (end: StartEnding): Promise<SaveOutcome> => {
    state.ending = end().finally(() => {
      state.ending = undefined
    })
    return state.ending
  }
  const { releaseLock, keepLock } = lockEnds(hold, records)

  return {
    save,
    flush,
    close: () => closeWith(state, () => startEnding(() => endOnce(releaseLock))),
    handOver: (beforeEnd) =>
      handOverWith(state, () => startEnding(() => endOnce(keepLock, beforeEnd)), hold),
    endWithoutSaving: () =>
      handOverWith(state, () => startEnding(() => endUnsaved(state, autosave)), hold),
    isClosed: () => state.closed,
  }
}
