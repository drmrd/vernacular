import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { InMemoryDirectory } from '../fs/in-memory-directory'
import { InMemoryProjectIndex } from '../project-index/in-memory-project-index'
import type { ProjectIndex } from '../project-index/project-index'
import { failingIndex, sampleRecord } from '../project-index/project-record-test-kit'
import { hasSwitchedToMemory, withMemoryFallback } from '../project-index/with-memory-fallback'
import { WorkspaceFiles } from '../project-files/workspace-files'
import { fileSystemMayHoldProjects, noteFileSystemUse, readFileSystemUse } from './file-system-use'
import {
  clearFileSystemUse,
  plantFileSystemUse,
  storedFileSystemUse,
} from './file-system-use-test-support'

function refuse(...methods: readonly ('getItem' | 'setItem' | 'removeItem')[]): void {
  for (const method of methods) {
    vi.spyOn(Storage.prototype, method).mockImplementation(() => {
      throw new DOMException('the storage is refused', 'SecurityError')
    })
  }
}

/** The ways in which localStorage can refuse, and how a test makes it refuse. */
const REFUSALS: readonly (readonly [string, () => void])[] = [
  ['reads', () => refuse('getItem')],
  ['writes', () => refuse('setItem', 'removeItem')],
  ['reads and writes', () => refuse('getItem', 'setItem', 'removeItem')],
  ['every call, as it is missing', () => vi.stubGlobal('localStorage', undefined)],
]

/** What IndexedDB holds: one document for each of the ids. */
async function databaseHolding(...ids: string[]): Promise<WorkspaceFiles> {
  const directory = new InMemoryDirectory()
  for (const id of ids) await directory.writeFile(`${id}/vernacular.json`, Uint8Array.of(1))
  return new WorkspaceFiles(directory, { durable: true })
}

/** An index with a workspace record for each of the ids. */
async function indexNaming(...ids: string[]): Promise<InMemoryProjectIndex> {
  const index = new InMemoryProjectIndex()
  for (const id of ids) await index.put(sampleRecord({ id }))
  return index
}

beforeEach(() => {
  clearFileSystemUse()
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  clearFileSystemUse()
})

describe('the mark of the use of the file system', () => {
  it('is absent in a browser that noted nothing', () => {
    expect(readFileSystemUse()).toBeUndefined()
  })

  it.each(['used', 'never-used'] as const)('reads %s after that use was noted', (use) => {
    noteFileSystemUse(use)

    expect(readFileSystemUse()).toBe(use)
    expect(storedFileSystemUse()).toBe(use)
  })

  it.each(REFUSALS)(
    'neither reads nor notes with a throw when localStorage refuses %s',
    (_, on) => {
      on()

      expect(() => noteFileSystemUse('used')).not.toThrow()
      expect(() => readFileSystemUse()).not.toThrow()
    },
  )

  it('leaves no mark when the write of used over never-used is refused', () => {
    plantFileSystemUse('never-used')
    refuse('setItem')

    noteFileSystemUse('used')
    vi.restoreAllMocks()

    expect(storedFileSystemUse()).toBeUndefined()
  })
})

describe('whether the file system may hold projects, in a browser with a mark', () => {
  it.each([
    ['used', true],
    ['never-used', false],
  ] as const)('answers a mark of %s with %s, and asks nothing else', async (use, answer) => {
    plantFileSystemUse(use)
    const ids = vi.fn(async () => [])
    const index = failingIndex()

    expect(await fileSystemMayHoldProjects({ ids }, index)).toBe(answer)

    expect(ids).not.toHaveBeenCalled()
    expect(index.calls()).toBe(0)
    expect(storedFileSystemUse()).toBe(use)
  })
})

describe('whether the file system may hold projects, in a browser with no mark', () => {
  it('says so, and notes nothing, when the index names a project that IndexedDB lacks', async () => {
    const stored = await databaseHolding('listed')
    const index = await indexNaming('listed', 'elsewhere')

    expect(await fileSystemMayHoldProjects(stored, index)).toBe(true)
    expect(storedFileSystemUse()).toBeUndefined()

    expect(await fileSystemMayHoldProjects(stored, index)).toBe(true)
  })

  it.each([
    ['only projects that IndexedDB lists', ['listed']],
    ['no project', []],
  ])('notes never-used when the index names %s', async (_, ids: string[]) => {
    const stored = await databaseHolding(...ids)

    expect(await fileSystemMayHoldProjects(stored, await indexNaming(...ids))).toBe(false)
    expect(storedFileSystemUse()).toBe('never-used')
  })

  it.each([
    ['used', true],
    ['never-used', false],
  ] as const)(
    'follows a mark of %s that another tab noted while it read what IndexedDB holds',
    async (use, answer) => {
      const ids = async () => {
        plantFileSystemUse(use)
        return []
      }

      expect(await fileSystemMayHoldProjects({ ids }, await indexNaming())).toBe(answer)
      expect(storedFileSystemUse()).toBe(use)
    },
  )

  it('takes a record of a folder project for no sign of the file system', async () => {
    const index = new InMemoryProjectIndex()
    await index.put(
      sampleRecord({ id: 'in-a-folder', location: { kind: 'folder', folderName: 'Plans' } }),
    )

    expect(await fileSystemMayHoldProjects(await databaseHolding(), index)).toBe(false)
    expect(storedFileSystemUse()).toBe('never-used')
  })

  it.each([
    ['only projects that IndexedDB lists', ['listed']],
    ['no project', []],
  ])(
    'still says no after a delete left a record, where the first start found %s',
    async (_, ids: string[]) => {
      const stored = await databaseHolding(...ids)
      const index = await indexNaming(...ids)

      expect(await fileSystemMayHoldProjects(stored, index)).toBe(false)
      await index.put(sampleRecord({ id: 'deleted-halfway' }))

      expect(await fileSystemMayHoldProjects(stored, index)).toBe(false)
    },
  )
})

/** A fall-back index whose first index refuses, so that it answers from memory. */
function fallingBackIndex(): ProjectIndex {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  return withMemoryFallback(failingIndex())
}

describe('whether the file system may hold projects, when nothing can be known', () => {
  it.each([
    ['the index cannot be read', async () => failingIndex()],
    [
      'the index switches to memory when it is read',
      async (): Promise<ProjectIndex> => fallingBackIndex(),
    ],
    [
      'the index switched to memory before',
      async () => {
        const index = fallingBackIndex()
        await index.all()
        expect(hasSwitchedToMemory(index)).toBe(true)
        return index
      },
    ],
  ])('says that it may, and notes nothing, when %s', async (_, unreadable) => {
    const stored = await databaseHolding('listed')

    expect(await fileSystemMayHoldProjects(stored, await unreadable())).toBe(true)
    expect(storedFileSystemUse()).toBeUndefined()
  })

  it('says that it may, and notes nothing, when the ids of IndexedDB cannot be read', async () => {
    const stored = { ids: () => Promise.reject(new Error('IndexedDB did not answer')) }

    expect(await fileSystemMayHoldProjects(stored, await indexNaming('listed'))).toBe(true)
    expect(storedFileSystemUse()).toBeUndefined()
  })
})

describe('whether the file system may hold projects, when localStorage refuses', () => {
  it.each(REFUSALS)('decides by the index when localStorage refuses %s', async (_, on) => {
    const stored = await databaseHolding('listed')
    const missing = await indexNaming('listed', 'elsewhere')
    const complete = await indexNaming('listed')
    on()

    await expect(fileSystemMayHoldProjects(stored, missing)).resolves.toBe(true)
    await expect(fileSystemMayHoldProjects(stored, complete)).resolves.toBe(false)
  })
})
