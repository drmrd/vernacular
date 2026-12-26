import { describe, expect, it } from 'vitest'
import { ASSET_DIRECTORY_PREFIX } from '../directory-asset-cache'
import { ReadCountingDirectory } from '../documents/document-store-test-kit'
import type { DirectoryPort } from '../fs/directory-port'
import { InMemoryDirectory } from '../fs/in-memory-directory'
import { SubdirectoryPort } from '../fs/subdirectory-port'
import { SnapshotStore } from '../snapshots/snapshot-store'
import { createEmptyProject } from '../../core'
import { InvalidProjectIdError } from './project-id-guard'
import { WorkspaceFiles } from './workspace-files'

const HASH = 'abc123'
const ASSET_PATH = `${ASSET_DIRECTORY_PREFIX}/${HASH}`
const DOCUMENT_A = Uint8Array.of(1, 1)
const DOCUMENT_B = Uint8Array.of(2, 2)
const ASSET_BYTES = Uint8Array.of(7, 8, 9)

async function seededRoot(): Promise<InMemoryDirectory> {
  const root = new InMemoryDirectory()
  await root.writeFile('a/vernacular.json', DOCUMENT_A)
  await root.writeFile('a/.house-backups/old.json', Uint8Array.of(3))
  await root.writeFile('a/.house-autosave/latest.json', Uint8Array.of(4))
  await root.writeFile('b/vernacular.json', DOCUMENT_B)
  await root.writeFile('b/.house-backups/old.json', Uint8Array.of(5))
  await root.writeFile(ASSET_PATH, ASSET_BYTES)
  await root.writeFile('c/.house-backups/x.json', Uint8Array.of(6))
  await root.writeFile('notes.txt', Uint8Array.of(10))
  return root
}

/** Test support: passes every call through and records the names of the members called. */
class CallRecordingDirectory implements DirectoryPort {
  readonly calls: { member: string; path: string }[] = []

  constructor(private readonly inner: DirectoryPort) {}

  readFile(path: string): Promise<Uint8Array | undefined> {
    this.calls.push({ member: 'readFile', path })
    return this.inner.readFile(path)
  }

  writeFile(path: string, bytes: Uint8Array): Promise<void> {
    this.calls.push({ member: 'writeFile', path })
    return this.inner.writeFile(path, bytes)
  }

  removeFile(path: string): Promise<void> {
    this.calls.push({ member: 'removeFile', path })
    return this.inner.removeFile(path)
  }

  list(prefix: string): Promise<string[]> {
    this.calls.push({ member: 'list', path: prefix })
    return this.inner.list(prefix)
  }

  byteLengthOf(path: string): Promise<number | undefined> {
    this.calls.push({ member: 'byteLengthOf', path })
    return this.inner.byteLengthOf(path)
  }

  modifiedAt(path: string): Promise<string | undefined> {
    this.calls.push({ member: 'modifiedAt', path })
    return this.inner.modifiedAt(path)
  }

  removeTree(prefix: string): Promise<void> {
    this.calls.push({ member: 'removeTree', path: prefix })
    return this.inner.removeTree(prefix)
  }
}

async function readAll(root: DirectoryPort, paths: string[]): Promise<(Uint8Array | undefined)[]> {
  return Promise.all(paths.map((path) => root.readFile(path)))
}

const SEEDED_PATHS = [
  'a/vernacular.json',
  'a/.house-backups/old.json',
  'a/.house-autosave/latest.json',
  'b/vernacular.json',
  'b/.house-backups/old.json',
  ASSET_PATH,
  'c/.house-backups/x.json',
  'notes.txt',
]

/** The error that a call raised, whether it threw at once or rejected. */
async function errorOf(call: () => unknown): Promise<unknown> {
  try {
    await call()
  } catch (error) {
    return error
  }
  return undefined
}

function expectInvalidProjectId(error: unknown, id: string): void {
  expect(error).toBeInstanceOf(InvalidProjectIdError)
  const message = (error as Error).message
  expect(message).toContain(JSON.stringify(id))
  expect(message.toLowerCase()).toContain('project id')
}

async function recoverableIdsOf(root: DirectoryPort): Promise<string[]> {
  const projects = await new WorkspaceFiles(root, { durable: true }).recoverableProjects()
  return projects.map((project) => project.id)
}

describe('WorkspaceFiles', () => {
  it('lists the ids of the directories that hold a document, sorted', async () => {
    const files = new WorkspaceFiles(await seededRoot(), { durable: true })

    expect(await files.ids()).toEqual(['a', 'b'])
  })

  it('answers the list of ids without reading any file', async () => {
    const root = new ReadCountingDirectory(await seededRoot())
    const files = new WorkspaceFiles(root, { durable: true })

    await files.ids()

    expect(root.reads).toBe(0)
  })

  it('lists no id for an empty root', async () => {
    const files = new WorkspaceFiles(new InMemoryDirectory(), { durable: false })

    expect(await files.ids()).toEqual([])
  })

  it('reflects the durable option', () => {
    const root = new InMemoryDirectory()

    expect(new WorkspaceFiles(root, { durable: true }).durable).toBe(true)
    expect(new WorkspaceFiles(root, { durable: false }).durable).toBe(false)
  })

  it('keeps one project in a directory named by its id', async () => {
    const root = new InMemoryDirectory()
    const files = new WorkspaceFiles(root, { durable: true })

    await files.projectDirectory('a').writeFile('vernacular.json', DOCUMENT_A)

    expect(await root.readFile('a/vernacular.json')).toEqual(DOCUMENT_A)
    expect(await files.projectDirectory('a').readFile('vernacular.json')).toEqual(DOCUMENT_A)
  })

  it('shares one asset pool at the assets directory between every project', async () => {
    const root = new InMemoryDirectory()
    const files = new WorkspaceFiles(root, { durable: true })

    await files.assetsFor('a').put(HASH, ASSET_BYTES)

    expect(await root.readFile(ASSET_PATH)).toEqual(ASSET_BYTES)
    expect(await files.assetsFor('b').has(HASH)).toBe(true)
    expect(await files.assetsFor('b').get(HASH)).toEqual(ASSET_BYTES)
  })

  describe('after removing a project', () => {
    const KEPT_PATHS = [
      'b/vernacular.json',
      'b/.house-backups/old.json',
      ASSET_PATH,
      'c/.house-backups/x.json',
      'notes.txt',
    ]

    it('leaves nothing under the removed id in the root', async () => {
      const root = await seededRoot()
      const files = new WorkspaceFiles(root, { durable: true })

      await files.remove('a')

      // The in-memory port has no directories, so "no empty directory" is checked
      // on a real file system by a later browser test.
      expect(await root.list('')).not.toContain('a')
      expect(await root.list('a')).toEqual([])
      expect(await files.ids()).toEqual(['b'])
    })

    it('leaves every other file byte-identical', async () => {
      const root = await seededRoot()
      const before = await readAll(root, KEPT_PATHS)

      await new WorkspaceFiles(root, { durable: true }).remove('a')

      expect(await readAll(root, KEPT_PATHS)).toEqual(before)
    })

    it('removes the project as one tree and removes no single file', async () => {
      const root = new CallRecordingDirectory(await seededRoot())
      const files = new WorkspaceFiles(root, { durable: true })

      await files.remove('a')

      const removals = root.calls.filter(
        ({ member }) => member === 'removeTree' || member === 'removeFile',
      )
      expect(removals).toEqual([{ member: 'removeTree', path: 'a' }])
    })

    it('resolves without error for an id that does not exist', async () => {
      const root = await seededRoot()
      const files = new WorkspaceFiles(root, { durable: true })

      await expect(files.remove('missing')).resolves.toBeUndefined()
      expect(await files.ids()).toEqual(['a', 'b'])
    })
  })

  describe.each(['assets', '', 'a/b', '.', '..'])('for the reserved or malformed id %j', (id) => {
    it('refuses to remove it with an invalid project id error, and leaves the root untouched', async () => {
      const root = await seededRoot()
      const listing = await root.list('')
      const before = await readAll(root, SEEDED_PATHS)
      const files = new WorkspaceFiles(root, { durable: true })

      expectInvalidProjectId(await errorOf(() => files.remove(id)), id)

      expect((await root.list('')).sort()).toEqual(listing.sort())
      expect(await readAll(root, SEEDED_PATHS)).toEqual(before)
    })

    it('refuses to give a project directory for it', async () => {
      const files = new WorkspaceFiles(await seededRoot(), { durable: true })

      let thrown: unknown
      try {
        files.projectDirectory(id)
      } catch (error) {
        thrown = error
      }

      expectInvalidProjectId(thrown, id)
    })
  })

  it('lists never-saved projects with their newest snapshot time, from the oldest to the newest, not by id', async () => {
    const root = new InMemoryDirectory()
    const project = createEmptyProject({
      name: 'Snap',
      units: 'imperial',
      period: 'modern',
      appVersion: '0.0.0',
    })
    await new SnapshotStore(new SubdirectoryPort(root, 'zulu'), { now: () => 1000 }).writeSnapshot(
      project,
    )
    await new SnapshotStore(new SubdirectoryPort(root, 'alpha'), { now: () => 2000 }).writeSnapshot(
      project,
    )

    expect(await new WorkspaceFiles(root, { durable: true }).recoverableProjects()).toEqual([
      { id: 'zulu', newestSnapshotAt: 1000 },
      { id: 'alpha', newestSnapshotAt: 2000 },
    ])
  })
})

interface FailingPaths {
  reads?: (path: string) => boolean
  lists?: (prefix: string) => boolean
  times?: (path: string) => boolean
}

/** Test support: passes every call through, but rejects the reads, listings, and times chosen. */
function failingDirectory(inner: DirectoryPort, failing: FailingPaths): DirectoryPort {
  const unreadable = <T>(
    fails: ((path: string) => boolean) | undefined,
    path: string,
    ok: () => Promise<T>,
  ) => (fails?.(path) ? Promise.reject(new Error('unreadable')) : ok())
  return {
    readFile: (path) => unreadable(failing.reads, path, () => inner.readFile(path)),
    writeFile: (path, bytes) => inner.writeFile(path, bytes),
    removeFile: (path) => inner.removeFile(path),
    list: (prefix) => unreadable(failing.lists, prefix, () => inner.list(prefix)),
    modifiedAt: (path) => unreadable(failing.times, path, () => inner.modifiedAt(path)),
    removeTree: (prefix) => inner.removeTree(prefix),
    byteLengthOf: (path) => inner.byteLengthOf(path),
  }
}

describe('recoverableProjects with awkward snapshots', () => {
  const project = createEmptyProject({
    name: 'Snap',
    units: 'imperial',
    period: 'modern',
    appVersion: '0.0.0',
  })

  async function snapshotAt(root: DirectoryPort, id: string, time: number): Promise<void> {
    await new SnapshotStore(new SubdirectoryPort(root, id), { now: () => time }).writeSnapshot(
      project,
    )
  }

  it('leaves out a project whose only snapshot name has no timestamp', async () => {
    const root = new InMemoryDirectory()
    await root.writeFile('zulu/.house-autosave/snapshot-x.json', Uint8Array.of(1))
    await snapshotAt(root, 'alpha', 2000)

    expect(await recoverableIdsOf(root)).toEqual(['alpha'])
  })

  it('still lists the other recoverable projects when one project snapshot cannot be read', async () => {
    const inner = new InMemoryDirectory()
    await snapshotAt(inner, 'broken', 1000)
    await snapshotAt(inner, 'alpha', 2000)
    const failing = failingDirectory(inner, {
      reads: (path) => path.startsWith('broken/'),
      lists: (prefix) => prefix.startsWith('broken'),
      times: (path) => path.startsWith('broken/'),
    })

    expect(await recoverableIdsOf(failing)).toContain('alpha')
  })

  it('lists a project by its rolling snapshot when its recovered copy cannot be read', async () => {
    const inner = new InMemoryDirectory()
    await snapshotAt(inner, 'alpha', 2000)
    await snapshotAt(inner, 'broken', 1000)
    await inner.writeFile('broken/.house-autosave/recovered-3000.json', Uint8Array.of(1))
    const failing = failingDirectory(inner, { reads: (path) => path.includes('/recovered-') })

    expect(await recoverableIdsOf(failing)).toEqual(['broken', 'alpha'])
  })

  it('skips a project whose recovered copy is listed but cannot be read, and lists the healthy one', async () => {
    const inner = new InMemoryDirectory()
    await snapshotAt(inner, 'alpha', 2000)
    await inner.writeFile('broken/.house-autosave/recovered-1000.json', Uint8Array.of(1))
    const failing = failingDirectory(inner, { reads: (path) => path.startsWith('broken/') })

    expect(await recoverableIdsOf(failing)).toEqual(['alpha'])
  })

  it.each([
    ['empty', new Uint8Array()],
    ['not decodable', new TextEncoder().encode('not json')],
  ])(
    'leaves out a project whose only rolling snapshot is %s, and lists the one that restores',
    async (_label, badBytes) => {
      const root = new InMemoryDirectory()
      await snapshotAt(root, 'alpha', 1000)
      await root.writeFile('zulu/.house-autosave/snapshot-2000.json', badBytes)

      expect(await recoverableIdsOf(root)).toEqual(['alpha'])
    },
  )

  it('lists projects with equal newest snapshot times by id ascending', async () => {
    const root = new InMemoryDirectory()
    await snapshotAt(root, 'zulu', 1000)
    await snapshotAt(root, 'alpha', 1000)

    expect(await recoverableIdsOf(root)).toEqual(['alpha', 'zulu'])
  })

  it('gives the time of a recovered copy that is newer than the rolling snapshots', async () => {
    const root = new InMemoryDirectory()
    await snapshotAt(root, 'alpha', 1000)
    const snapshotBytes = await root.readFile('alpha/.house-autosave/snapshot-1000.json')
    expect(snapshotBytes).toBeDefined()
    await root.writeFile('alpha/.house-autosave/recovered-3000.json', snapshotBytes!)

    expect(await new WorkspaceFiles(root, { durable: true }).recoverableProjects()).toEqual([
      { id: 'alpha', newestSnapshotAt: 3000 },
    ])
  })
})
