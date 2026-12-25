import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearBrowserNotes } from './browser-notes-test-support'
import { FileSystemDirectory } from './fs/file-system-directory'
import { fakeFileSystemRoot } from './fs/fake-file-system-root-test-support'
import { IndexedDbProjectStore } from './indexeddb/indexeddb-project-store'
import { plantFileSystemUse, storedFileSystemUse } from './opfs/file-system-use-test-support'
import { createFallbackProjectStorage, createOpfsProjectStorage } from './project-storage'
import { InMemoryProjectIndex } from './project-index/in-memory-project-index'
import { projectNamed } from './project-storage-test-support'

const DATABASE = 'vernacular'
/** How long a start waits for an answer of IndexedDB. */
const OPEN_WAIT_MILLISECONDS = 3000

beforeEach(() => {
  clearBrowserNotes()
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
  clearBrowserNotes()
})

function refusedOpen() {
  return vi.fn((...request: unknown[]) => {
    throw new DOMException(`${String(request[0])} is refused`, 'UnknownError')
  })
}

async function storageOverFake() {
  const root = fakeFileSystemRoot()
  const storage = await createOpfsProjectStorage(root.handle)
  return { storage, files: new FileSystemDirectory(root.handle) }
}

/** The file system alone takes a save and lists it. */
async function expectTheFileSystemToWork({
  storage,
  files,
}: Awaited<ReturnType<typeof storageOverFake>>): Promise<void> {
  await storage.store.save('fresh', projectNamed('Fresh house'))

  expect((await storage.store.list()).map((summary) => summary.id)).toEqual(['fresh'])
  expect(await files.readFile('fresh/vernacular.json')).toBeDefined()
}

describe('createOpfsProjectStorage where there is no other store', () => {
  it('works on the given root, and misses no project, without IndexedDB', async () => {
    vi.stubGlobal('indexedDB', undefined)

    const overFake = await storageOverFake()

    expect(overFake.storage.store.mayMissProjects).toBe(false)
    await expectTheFileSystemToWork(overFake)
  })

  it('opens no database when the browser has none of the projects', async () => {
    const open = refusedOpen()
    const databases = () => Promise.resolve([{ name: 'vernacular-project-index', version: 1 }])
    vi.stubGlobal('indexedDB', { open, databases })

    const overFake = await storageOverFake()

    expect(open).not.toHaveBeenCalled()
    expect(overFake.storage.store.mayMissProjects).toBe(false)
    await expectTheFileSystemToWork(overFake)
  })
})

describe('createOpfsProjectStorage where the other store does not open', () => {
  it.each([
    ['lists it', { databases: () => Promise.resolve([{ name: DATABASE, version: 2 }]) }],
    [
      'lists it beside another database',
      {
        databases: () =>
          Promise.resolve([{ name: 'vernacular-project-index' }, { name: DATABASE }]),
      },
    ],
    ['cannot say which databases exist', {}],
    ['refuses to say which databases exist', { databases: () => Promise.reject(new Error('no')) }],
  ])(
    'tries to open it when the browser %s, and works on the file system alone',
    async (_, answer) => {
      const open = refusedOpen()
      vi.stubGlobal('indexedDB', { open, ...answer })

      const overFake = await storageOverFake()

      expect(open.mock.calls[0]?.[0]).toBe(DATABASE)
      expect(overFake.storage.store.mayMissProjects).toBe(true)
      await expectTheFileSystemToWork(overFake)
    },
  )

  it('waits no longer than the open wait for the list of databases', async () => {
    vi.useFakeTimers()
    const open = refusedOpen()
    vi.stubGlobal('indexedDB', { open, databases: () => new Promise(() => undefined) })

    const pending = storageOverFake()
    await vi.advanceTimersByTimeAsync(OPEN_WAIT_MILLISECONDS)
    const overFake = await pending

    expect(open).toHaveBeenCalled()
    expect(overFake.storage.store.mayMissProjects).toBe(true)
  })

  it('settles when neither the list of databases nor the open ever answers', async () => {
    vi.useFakeTimers()
    const open = vi.fn(() => ({}))
    vi.stubGlobal('indexedDB', { open, databases: () => new Promise(() => undefined) })

    const pending = storageOverFake()
    await vi.advanceTimersByTimeAsync(2 * OPEN_WAIT_MILLISECONDS)
    const overFake = await pending

    expect(open).toHaveBeenCalled()
    expect(overFake.storage.store.mayMissProjects).toBe(true)
  })
})

describe('createOpfsProjectStorage and the mark of the file system', () => {
  it.each([undefined, 'never-used'] as const)(
    'notes that the file system is used, where the mark was %s',
    async (earlier) => {
      if (earlier !== undefined) plantFileSystemUse(earlier)
      vi.stubGlobal('indexedDB', undefined)

      await storageOverFake()

      expect(storedFileSystemUse()).toBe('used')
    },
  )

  it('notes the use also when the other store cannot be listed', async () => {
    vi.stubGlobal('indexedDB', { open: refusedOpen() })

    const overFake = await storageOverFake()

    expect(overFake.storage.store.mayMissProjects).toBe(true)
    expect(storedFileSystemUse()).toBe('used')
  })
})

describe('createFallbackProjectStorage', () => {
  it.each([
    ['used', true],
    ['never-used', false],
  ] as const)(
    'gives the IndexedDB pair, which after a mark of %s may miss projects: %s',
    async (use, mayMiss) => {
      plantFileSystemUse(use)
      vi.stubGlobal('indexedDB', {})

      const storage = await createFallbackProjectStorage(new InMemoryProjectIndex())

      expect(storage.store).toBeInstanceOf(IndexedDbProjectStore)
      expect(storage.assets).toBeDefined()
      expect(storage.store.mayMissProjects).toBe(mayMiss)
    },
  )
})
