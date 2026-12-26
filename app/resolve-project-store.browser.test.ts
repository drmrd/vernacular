import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createEmptyProject } from '../core'
import { InMemoryProjectIndex } from '../storage'
import type { ProjectStorage } from '../storage'
import {
  clearProjectStores,
  projectDatabaseExists,
  refuseOriginPrivateFileSystem,
  seedNewerProjectDatabase,
} from '../storage/browser-storage-test-support'
import { clearBrowserNotes } from '../storage/browser-notes-test-support'
import { addressFor, parseAddress } from './address'
import { resolveProjectStorage } from './resolve-project-store'

const FIRST_ID = 'resolve-first-start'
const SECOND_ID = 'resolve-second-start'
const ASSET_HASH = 'ab'.repeat(32)
const ASSET_BYTES = Uint8Array.of(9, 8, 7)
const STORED = {
  projectIds: [FIRST_ID, SECOND_ID, 'current', 'current-other-store'],
  assetHashes: [ASSET_HASH],
}

beforeEach(async () => {
  clearBrowserNotes()
  await clearProjectStores(STORED)
})

afterEach(async () => {
  vi.restoreAllMocks()
  clearBrowserNotes()
  await clearProjectStores(STORED)
})

function start(): Promise<ProjectStorage> {
  return resolveProjectStorage(new InMemoryProjectIndex())
}

async function startWithoutTheFileSystem(): Promise<ProjectStorage> {
  const refusal = refuseOriginPrivateFileSystem()
  const storage = await start()
  refusal.mockRestore()
  return storage
}

async function save(storage: ProjectStorage, id: string, name: string): Promise<void> {
  const options = { name, units: 'imperial', period: 'modern', appVersion: '0.0.0' } as const
  await storage.store.save(id, createEmptyProject(options))
}

async function listedIds(storage: ProjectStorage): Promise<string[]> {
  return (await storage.store.list()).map((summary) => summary.id)
}

async function nameOf(storage: ProjectStorage, id: string): Promise<string | undefined> {
  const read = await storage.store.read(id)
  return read.ok ? read.value.project.meta.name : undefined
}

describe('starts on the two stores of one browser', () => {
  it('lists and opens what a start without the file system stored, with its asset', async () => {
    await save(await start(), FIRST_ID, 'First house')
    const second = await startWithoutTheFileSystem()
    await save(second, SECOND_ID, 'Second house')
    await second.assets.put(ASSET_HASH, ASSET_BYTES)

    const third = await start()

    expect(await listedIds(third)).toEqual(expect.arrayContaining([FIRST_ID, SECOND_ID]))
    expect(await nameOf(third, FIRST_ID)).toBe('First house')
    expect(await nameOf(third, SECOND_ID)).toBe('Second house')
    expect(await third.assets.get(ASSET_HASH)).toEqual(ASSET_BYTES)
    expect(third.store.mayMissProjects).toBe(false)
  })

  it('gives each of two projects with one id an address that leads back to it', async () => {
    await save(await start(), 'current', 'File house')
    await save(await startWithoutTheFileSystem(), 'current', 'Database house')

    const storage = await start()
    const ids = await listedIds(storage)

    expect(ids).toEqual(expect.arrayContaining(['current', 'current-other-store']))
    for (const id of ids) {
      const place = { kind: 'project', id } as const
      expect(parseAddress(addressFor(place))).toEqual(place)
    }
    expect(await nameOf(storage, 'current')).toBe('File house')
    expect(await nameOf(storage, 'current-other-store')).toBe('Database house')

    const fallback = await startWithoutTheFileSystem()
    expect(await nameOf(fallback, 'current-other-store')).toBe('Database house')
    expect(await listedIds(fallback)).not.toContain('current')
  })
})

describe('a start on the file system beside the database', () => {
  it('creates no database of projects where there is none, and misses nothing', async () => {
    const storage = await start()
    await save(storage, FIRST_ID, 'First house')

    expect(await listedIds(storage)).toContain(FIRST_ID)
    expect(await projectDatabaseExists()).toBe(false)
    expect(storage.store.mayMissProjects).toBe(false)
  })

  it('works on the file system alone, and says so, when the database cannot be listed', async () => {
    await seedNewerProjectDatabase()

    const storage = await start()
    await save(storage, FIRST_ID, 'First house')

    expect(await nameOf(storage, FIRST_ID)).toBe('First house')
    expect(storage.store.mayMissProjects).toBe(true)
  })
})
