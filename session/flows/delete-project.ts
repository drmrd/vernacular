import type { ProjectRecord } from '../../storage'
import { callGuardedAsync } from '../guarded-call'
import type { DocumentHandle } from '../handle/handle-types'
import { UNREACHABLE_PROJECT } from '../handle/thrown-failures'
import type { SessionPorts } from '../ports'
import { isUnreachable } from '../projects/unreachable-project'
import { type AssetUsers, removableAssets, usersOf } from './asset-users'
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

/** What can still need an asset of the deleted project, besides the library and the copies. */
interface OtherUsers {
  readonly users: AssetUsers
  readonly current: DocumentHandle | undefined
}

/** The project that is open in this tab, and whether its changes are stored. */
interface OpenProject {
  readonly current: DocumentHandle | undefined
  readonly currentSaved: boolean
}

/**
 * Whether another tab has a project open besides the deleted one. Its undo steps cannot be read from
 * here. True when the locks cannot be read. Never rejects.
 */
async function mayBeOpenInAnotherTab(
  ports: SessionPorts,
  current: DocumentHandle | undefined,
  deletedId: string,
): Promise<boolean> {
  try {
    const held = await ports.locks.heldIds()
    return [...held].some((id) => id !== deletedId && id !== current?.id)
  } catch {
    return true
  }
}

/** The assets that the open project holds, its undo and redo steps included. */
function heldByOpenProject(
  current: DocumentHandle | undefined,
  deletedId: string,
): ReadonlySet<string> {
  return current === undefined || current.id === deletedId
    ? new Set()
    : current.session.heldAssetHashes()
}

/**
 * The assets that go with the project while no other tab has a project open. No asset goes while the
 * workspace may miss projects, since a project that it does not list may use it. The copies of the
 * others are read only when one could go.
 */
async function assetsToRemove(
  ports: SessionPorts,
  { users, current }: OtherUsers,
  { id, libraryHashes }: DeleteRequest,
): Promise<readonly string[]> {
  const candidates = ports.workspace.mayMissProjects
    ? []
    : removableAssets(id, users, libraryHashes)
  if (candidates.length === 0) {
    return []
  }
  const copied = await hashesInCopies(ports, id, users)
  if (copied === undefined) {
    return []
  }
  const held = heldByOpenProject(current, id)
  return candidates.filter((hash) => !copied.has(hash) && !held.has(hash))
}

/** The document, then the record, then the assets that only this project used. */
async function removeProjectAndItsAssets(
  ports: SessionPorts,
  { current, currentSaved }: OpenProject,
  request: DeleteRequest,
): Promise<Removal> {
  const { id } = request
  try {
    // The locks come first: a tab that has closed by then has saved, so the later reads see its assets.
    const openInAnotherTab = await mayBeOpenInAnotherTab(ports, current, id)
    const read = await usersOf(ports, current, { currentSaved })
    if (!read.ok) {
      return read
    }
    const removedAssets = openInAnotherTab
      ? []
      : await assetsToRemove(ports, { users: read.users, current }, request)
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

/** Whether the id may mean a project whose storage did not answer. Never rejects. */
async function mayBeUnreached(
  ports: SessionPorts,
  id: string,
  record: ProjectRecord | undefined,
): Promise<boolean> {
  return (
    ports.workspace.mayMeanUnreachedProject(id) ||
    (record !== undefined && (await isUnreachable(ports, record)))
  )
}

/**
 * Deletes the workspace project of the id: its document, backups, snapshots, and record, and the
 * pool assets that no other project, no recovery copy or backup of one, no undo or redo step of the
 * open project, and no library item uses. While another tab has another project open, every asset
 * stays. The open project's pending changes are written first, and the handle of the open project
 * ends before anything is removed. When that write fails, the delete goes on: the changes of the
 * deleted project go with it, and those of another open project stay in its session and are written
 * again after the removal. A folder project is never deleted, nor is a project whose storage did
 * not answer or may be the one that did not. The lock is held from before the first removal and
 * freed in every outcome. The promise never rejects.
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
  if (await mayBeUnreached(ports, request.id, isOpen ? undefined : read.record)) {
    return { ok: false, failure: storageFailureOf(UNREACHABLE_PROJECT), currentClosed: false }
  }
  const locked = await lockForDelete(ports, current, request.id)
  if (!locked.ok) {
    return locked
  }
  const { currentClosed, currentSaved } = locked
  try {
    const removal = await removeProjectAndItsAssets(ports, { current, currentSaved }, request)
    if (!currentSaved) {
      await callGuardedAsync(async () => current?.flush())
    }
    return { ...removal, currentClosed }
  } finally {
    await freeLock(locked.hold)
  }
}
