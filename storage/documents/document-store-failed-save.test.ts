import { afterEach, describe, expect, it, vi } from 'vitest'
import { createEmptyProject } from '../../core'
import type { Project } from '../../core'
import { FileSystemFolderProjectStore } from '../filesystem/file-system-folder-project-store'
import type { DirectoryPort } from '../fs/directory-port'
import { fakeFileSystemRoot } from '../fs/fake-file-system-root-test-support'
import type { FailingStep } from '../fs/fake-file-system-root-test-support'
import { FileSystemDirectory } from '../fs/file-system-directory'
import { stubIndexedDb } from '../indexeddb/fake-database-test-support'
import { IndexedDbDirectory } from '../indexeddb/indexeddb-directory'
import { OpfsProjectStore } from '../opfs/opfs-project-store'
import type { DocumentStore } from './document-store'
import { readProject, storeOver } from './document-store-test-kit'

const PROJECT_ID = 'house'

const FILE_SYSTEM_STORES = [
  {
    place: 'the origin private file system',
    storeOf: (directory: DirectoryPort): DocumentStore => new OpfsProjectStore(directory),
  },
  {
    place: 'a folder on disk',
    storeOf: (directory: DirectoryPort): DocumentStore =>
      new FileSystemFolderProjectStore(PROJECT_ID, directory),
  },
]

interface FailingStorage {
  /** A new store over the same stored bytes. */
  openStore(): DocumentStore
  /** Makes the next write of a file fail with `error`. */
  failNextWrite(error: DOMException): void
}

function fileSystemStorage(
  step: FailingStep,
  storeOf: (directory: DirectoryPort) => DocumentStore,
): FailingStorage {
  const root = fakeFileSystemRoot()
  return {
    openStore: () => storeOf(new FileSystemDirectory(root.handle)),
    failNextWrite: (error) => root.failNext(step, error),
  }
}

function indexedDbStorage(): FailingStorage {
  const database = stubIndexedDb()
  return {
    openStore: () => storeOver(new IndexedDbDirectory('failed-save-test')),
    failNextWrite: (error) => {
      database.writeFailure = error
    },
  }
}

function projectNamed(name: string): Project {
  return createEmptyProject({ name, units: 'metric', period: 'craftsman', appVersion: '0.1.0' })
}

async function expectTheFirstProjectToOutliveAFailedSave(storage: FailingStorage): Promise<void> {
  const store = storage.openStore()
  await store.save(PROJECT_ID, projectNamed('First House'))
  const first = await readProject(store, PROJECT_ID)
  const full = new DOMException('the storage is full', 'QuotaExceededError')
  storage.failNextWrite(full)

  await expect(store.save(PROJECT_ID, projectNamed('Second House'))).rejects.toBe(full)

  expect(await readProject(storage.openStore(), PROJECT_ID)).toEqual(first)
}

describe.each(FILE_SYSTEM_STORES)('a save that fails halfway in $place', ({ storeOf }) => {
  it.each(['createWritable', 'write', 'close'] as const)(
    'leaves the last stored project readable when %s fails',
    async (step) => {
      await expectTheFirstProjectToOutliveAFailedSave(fileSystemStorage(step, storeOf))
    },
  )
})

describe('a save that fails halfway in IndexedDB', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('leaves the last stored project readable when the transaction aborts', async () => {
    await expectTheFirstProjectToOutliveAFailedSave(indexedDbStorage())
  })
})
