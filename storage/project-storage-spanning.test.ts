import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearBrowserNotes } from './browser-notes-test-support'
import { readProject, storeOver } from './documents/document-store-test-kit'
import { fakeFileSystemRoot } from './fs/fake-file-system-root-test-support'
import { FileSystemDirectory } from './fs/file-system-directory'
import { InMemoryDirectory } from './fs/in-memory-directory'
import { storedFileSystemUse } from './opfs/file-system-use-test-support'
import { InMemoryProjectIndex } from './project-index/in-memory-project-index'
import { sampleRecord } from './project-index/project-record-test-kit'
import { createFallbackProjectStorage, createOpfsProjectStorage } from './project-storage'
import { projectNamed } from './project-storage-test-support'

/** The files of the IndexedDB database, in memory, as jsdom has no IndexedDB. */
const database = vi.hoisted(() => ({
  files: undefined as object | undefined,
  opened: [] as string[],
}))

vi.mock('./indexeddb/indexeddb-directory', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  // A class export legitimately keeps its PascalCase name in the mock.
  // eslint-disable-next-line @typescript-eslint/naming-convention
  IndexedDbDirectory: function openedDirectory(name: string) {
    database.opened.push(name)
    return database.files
  },
}))

const ASSET_HASH = 'cd'.repeat(32)
const NEW_HASH = 'ef'.repeat(32)
const ASSET_BYTES = Uint8Array.of(4, 5, 6)

let other = new InMemoryDirectory()

beforeEach(async () => {
  clearBrowserNotes()
  other = new InMemoryDirectory()
  database.files = other
  database.opened.length = 0
  await storeOver(other).save('old', projectNamed('Database house'))
  await other.writeFile(`assets/${ASSET_HASH}`, ASSET_BYTES)
  const databases = () => Promise.resolve([{ name: 'vernacular', version: 2 }])
  vi.stubGlobal('indexedDB', { databases })
})

afterEach(() => {
  vi.unstubAllGlobals()
  clearBrowserNotes()
})

describe('createOpfsProjectStorage where the browser has a database of projects', () => {
  it('lists and opens the projects of both stores, and misses none', async () => {
    const root = fakeFileSystemRoot()
    await storeOver(new FileSystemDirectory(root.handle)).save('fresh', projectNamed('File house'))

    const { store } = await createOpfsProjectStorage(root.handle)

    expect(database.opened).toContain('vernacular')
    expect((await store.list()).map((summary) => summary.id)).toEqual(['fresh', 'old'])
    expect((await readProject(store, 'old')).meta.name).toBe('Database house')
    expect((await readProject(store, 'fresh')).meta.name).toBe('File house')
    expect(store.mayMissProjects).toBe(false)
  })

  it('reads an asset of the database, and puts a new one on the file system', async () => {
    const root = fakeFileSystemRoot()

    const { assets } = await createOpfsProjectStorage(root.handle)
    await assets.put(NEW_HASH, ASSET_BYTES)

    expect(await assets.get(ASSET_HASH)).toEqual(ASSET_BYTES)
    const files = new FileSystemDirectory(root.handle)
    expect(await files.readFile(`assets/${NEW_HASH}`)).toEqual(ASSET_BYTES)
    expect(await other.readFile(`assets/${NEW_HASH}`)).toBeUndefined()
  })
})

/** A start whose probe of the file system failed, with an index that names these projects. */
async function fallbackStartWithRecords(...ids: string[]) {
  const index = new InMemoryProjectIndex()
  for (const id of ids) await index.put(sampleRecord({ id }))
  return createFallbackProjectStorage(index)
}

describe('createFallbackProjectStorage over the database of projects, with no mark', () => {
  it('misses no project when the database lists all that the index names', async () => {
    const { store, assets } = await fallbackStartWithRecords('old')

    expect(store.mayMissProjects).toBe(false)
    expect(storedFileSystemUse()).toBe('never-used')
    expect((await store.list()).map((summary) => summary.id)).toEqual(['old'])
    expect(await assets.get(ASSET_HASH)).toEqual(ASSET_BYTES)
  })

  it('may miss projects when the index names one that the database lacks', async () => {
    const { store } = await fallbackStartWithRecords('old', 'on-the-file-system')

    expect(store.mayMissProjects).toBe(true)
    expect(storedFileSystemUse()).toBeUndefined()
  })
})
