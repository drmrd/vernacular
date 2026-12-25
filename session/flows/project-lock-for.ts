import type { ProjectLockHold } from '../../storage'
import { callGuardedAsync } from '../guarded-call'
import { type HandOver, internalsOf } from '../handle/handle-internals'
import type { DocumentHandle } from '../handle/handle-types'
import type { SessionPorts } from '../ports'
import { storageFailureOf } from './card-flow-failures'

export type LockFailure =
  | { readonly kind: 'open-elsewhere' | 'flush-failed' }
  | { readonly kind: 'storage-unavailable'; readonly message: string }

/** The lock of the project, taken for a removal, or why it was not taken. */
export type LockResult =
  | { readonly ok: true; readonly hold: ProjectLockHold; readonly currentClosed: boolean }
  | { readonly ok: false; readonly failure: LockFailure; readonly currentClosed: boolean }

/** The lock taken for a delete, and whether the changes of the open project are stored. */
export type DeleteLockResult =
  | (Extract<LockResult, { readonly ok: true }> & { readonly currentSaved: boolean })
  | Extract<LockResult, { readonly ok: false }>

function failed(failure: LockFailure, currentClosed = false): Extract<LockResult, { ok: false }> {
  return { ok: false, failure, currentClosed }
}

/**
 * The lock that the open project's handle gave when it ended. Tells its record keeper that the lock
 * moved, and waits for the record write that runs. A handle that could not end stays open, with one
 * exception: when a close of the same handle overlaps, the hand-over gives flush-failed with
 * currentClosed false although the handle is closed.
 */
async function lockOfOpenProject(
  current: DocumentHandle,
  handedOver: HandOver,
): Promise<LockResult> {
  const { records } = internalsOf(current)
  if (!handedOver.ok) {
    return failed({ kind: 'flush-failed' })
  }
  records.lockReleased()
  await records.settled()
  return { ok: true, hold: handedOver.hold, currentClosed: true }
}

async function lockOfOtherProject(ports: SessionPorts, id: string): Promise<LockResult> {
  const hold = await ports.locks.tryAcquire(id)
  return hold === undefined
    ? failed({ kind: 'open-elsewhere' })
    : { ok: true, hold, currentClosed: false }
}

/**
 * Takes the lock of the project of the id before a removal. Another project that is open in this
 * tab is flushed first. The open project of the id ends through its hand-over, which saves its
 * pending changes and gives its lock to the caller. The promise never rejects.
 */
export async function lockFor(
  ports: SessionPorts,
  current: DocumentHandle | undefined,
  id: string,
): Promise<LockResult> {
  try {
    if (current?.id === id) {
      return await lockOfOpenProject(current, await internalsOf(current).handOver())
    }
    if (current !== undefined && !(await current.flush()).ok) {
      return failed({ kind: 'flush-failed' })
    }
    return await lockOfOtherProject(ports, id)
  } catch (error) {
    return failed(storageFailureOf(error))
  }
}

/** The lock of the open project, whose unsaved changes go when they cannot be stored. */
async function lockOfDeletedOpenProject(current: DocumentHandle): Promise<DeleteLockResult> {
  const internals = internalsOf(current)
  const saved = await internals.handOver()
  const ended = saved.ok ? saved : await internals.endWithoutSaving()
  const lock = await lockOfOpenProject(current, ended)
  return lock.ok ? { ...lock, currentSaved: saved.ok } : lock
}

/**
 * Takes the lock of the project of the id before its delete. A save that fails does not refuse it,
 * since the delete frees space: another project that is open in this tab stays open with its
 * changes, and the open project of the id ends without them. The promise never rejects.
 */
export async function lockForDelete(
  ports: SessionPorts,
  current: DocumentHandle | undefined,
  id: string,
): Promise<DeleteLockResult> {
  try {
    if (current?.id === id) {
      return await lockOfDeletedOpenProject(current)
    }
    const currentSaved = current === undefined || (await current.flush()).ok
    const lock = await lockOfOtherProject(ports, id)
    return lock.ok ? { ...lock, currentSaved } : lock
  } catch (error) {
    return failed(storageFailureOf(error))
  }
}

/** Frees the lock. Never rejects. */
export function freeLock(hold: ProjectLockHold): Promise<void> {
  return callGuardedAsync(() => hold.release())
}
