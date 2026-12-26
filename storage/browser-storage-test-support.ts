/**
 * Test support for the browser tests that start the application's storage from outside storage/,
 * where the lint rule keeps the storage APIs of the browser out.
 */

import { vi } from 'vitest'
import { deleteDatabaseNamed } from './indexeddb/legacy-records-test-kit'
import { DEFAULT_PROJECT_DATABASE_NAME } from './indexeddb/indexeddb-project-store'
import { PROJECT_INDEX_DATABASE_NAME } from './project-index/indexeddb-project-index'

/** A version that no build of the application opens. */
const NEWER_DATABASE_VERSION = 1000

/** Makes each call for the origin private file system reject, until the mocks are restored. */
export function refuseOriginPrivateFileSystem() {
  return vi
    .spyOn(navigator.storage, 'getDirectory')
    .mockRejectedValue(new DOMException('the file system did not answer', 'UnknownError'))
}

async function removeIfPresent(directory: FileSystemDirectoryHandle, name: string): Promise<void> {
  try {
    await directory.removeEntry(name, { recursive: true })
  } catch (error) {
    if (!(error instanceof DOMException && error.name === 'NotFoundError')) throw error
  }
}

/** Deletes the database of the projects, and the named projects and assets of the file system. */
export async function clearProjectStores(stored: {
  projectIds: readonly string[]
  assetHashes: readonly string[]
}): Promise<void> {
  await deleteDatabaseNamed(DEFAULT_PROJECT_DATABASE_NAME)
  const root = await navigator.storage.getDirectory()
  for (const id of stored.projectIds) await removeIfPresent(root, id)
  const assets = await root.getDirectoryHandle('assets', { create: true })
  for (const hash of stored.assetHashes) await removeIfPresent(assets, hash)
}

/** Deletes the database of the project index, so that no record of an earlier test stays. */
export function clearProjectIndex(): Promise<void> {
  return deleteDatabaseNamed(PROJECT_INDEX_DATABASE_NAME)
}

export async function projectDatabaseExists(): Promise<boolean> {
  const databases = await indexedDB.databases()
  return databases.some((database) => database.name === DEFAULT_PROJECT_DATABASE_NAME)
}

/** Leaves the database of the projects at a version that this build cannot open. */
export function seedNewerProjectDatabase(): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DEFAULT_PROJECT_DATABASE_NAME, NEWER_DATABASE_VERSION)
    request.onsuccess = () => {
      request.result.close()
      resolve()
    }
    request.onerror = () => reject(request.error)
  })
}
