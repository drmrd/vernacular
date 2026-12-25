import { callGuardedAsync } from '../guarded-call'
import type { DocumentHandle } from '../handle/handle-types'
import { UNREACHABLE_PROJECT } from '../handle/thrown-failures'
import type { SessionPorts } from '../ports'
import { isUnreachable } from '../projects/unreachable-project'
import { type AssetUsers, removableAssets, type UsersResult, usersOf } from './asset-users'
import { readRecord, storageFailureOf } from './card-flow-failures'
import { hashesInCopies } from './copied-assets'
import { freeLock, lockForDelete } from './project-lock-for'

export interface DeleteRequest {
  readonly id: string
  /** Every content hash that the user's library holds, or undefined when that is not known. */
  readonly libraryHashes: ReadonlySet<string> | undefined
}

export type DeleteFailure =
  | { readonly kind: 'open-elsewhere' | 'flush-failed' | 'folder-project' }
  | { readonly kind: 'storage-unavailable'; readonly message: string }

export type DeleteResult =
  | {
      readonly ok: true
      readonly currentClosed: boolean
      readonly removedAssets: readonly string[]
    }
  | { readonly ok: false; readonly failure: DeleteFailure; readonly currentClosed: boolean }

type Removal =
  | { readonly ok: true; readonly removedAssets: readonly string[] }
  | { readonly ok: false; readonly failure: DeleteFailure }

/**
 * The assets that go with the project. No asset goes while the workspace may miss projects, since a
 * project that it does not list may use it. The copies of the others are read only when one could go.
 */
async function assetsToRemove(
  ports: SessionPorts,
  users: AssetUsers,
  { id, libraryHashes }: DeleteRequest,
): Promise<readonly string[]> {
  const candidates = ports.workspace.mayMissProjects
    ? []
    : removableAssets(id, users, libraryHashes)
  if (candidates.length === 0) {
    return candidates
  }
  const copied = await hashesInCopies(ports, id, users)
  return copied === undefined ? [] : candidates.filter((hash) => !copied.has(hash))
}

/** The document, then the record, then the assets that only this project used. */
async function removeProjectAndItsAssets(
  ports: SessionPorts,
  read: UsersResult,
  request: DeleteRequest,
): Promise<Removal> {
  try {
    if (!read.ok) {
      return read
    }
    const { id } = request
    const removedAssets = await assetsToRemove(ports, read.users, request)
    await ports.workspace.delete(id)
    await ports.index.remove(id)
    if (removedAssets.length > 0) {
      await ports.workspace.removeAssets(removedAssets)
    }
    return { ok: true, removedAssets }
  } catch (error) {
    return { ok: false, failure: storageFailureOf(error) }
  }
}

/**
 * Deletes the workspace project of the id: its document, backups, snapshots, and record, and the
 * pool assets that no other project, no recovery copy or backup of one, and no library item uses.
 * The open project's pending changes are written first, and the handle of the open project ends
 * before anything is removed. When that write fails, the delete goes on: the changes of the deleted
 * project go with it, and those of another open project stay in its session and are written again
 * after the removal. A folder project is never deleted, nor is a project whose storage did not
 * answer. The lock is held from before the first removal and freed in every outcome. The promise
 * never rejects.
 */
export async function deleteProject(
  ports: SessionPorts,
  current: DocumentHandle | undefined,
  request: DeleteRequest,
): Promise<DeleteResult> {
  const read = await readRecord(ports, request.id)
  if ('failure' in read) {
    return { ok: false, failure: read.failure, currentClosed: false }
  }
  if (read.record?.location.kind === 'folder') {
    return { ok: false, failure: { kind: 'folder-project' }, currentClosed: false }
  }
  const isOpen = current?.id === request.id
  if (!isOpen && read.record !== undefined && (await isUnreachable(ports, read.record))) {
    return { ok: false, failure: storageFailureOf(UNREACHABLE_PROJECT), currentClosed: false }
  }
  const locked = await lockForDelete(ports, current, request.id)
  if (!locked.ok) {
    return locked
  }
  const { currentClosed, currentSaved } = locked
  try {
    const users = await usersOf(ports, current, { currentSaved })
    const removal = await removeProjectAndItsAssets(ports, users, request)
    if (!currentSaved) {
      await callGuardedAsync(async () => current?.flush())
    }
    return { ...removal, currentClosed }
  } finally {
    await freeLock(locked.hold)
  }
}
