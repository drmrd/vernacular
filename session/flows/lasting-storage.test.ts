// @vitest-environment node
// Imports a project file; node aligns Uint8Array realms with fflate.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { InMemoryDirectory, createLastingStorageRequest } from '../../storage'
import {
  fakeStorage,
  noAnswer,
  type FakeStorageAnswers,
} from '../../storage/lasting-storage-test-support'
import { currentBytes, soundProject } from '../../tests/storage/conformance/conformance-documents'
import { DEFAULT_AUTOSAVE_DELAY_MS } from '../autosave/create-autosave'
import { settle } from '../autosave/save-gate-test-kit'
import {
  DOCUMENT_FILE,
  createTestPorts,
  follow,
  handleOf,
  openOrThrow,
  pickFolder,
  placeDocument,
  rename,
  workspaceRequest,
} from '../handle/handle-test-kit'
import type { TestPorts } from '../handle/handle-test-kit'
import { createNewProject } from './create-new-project'
import { importFile } from './import-file'
import { openFolder } from './open-folder'
import { restoreSnapshot } from './restore-snapshot'
import { PROJECT_ID, snapshotRecovered } from './restore-snapshot-test-kit'

const STORED_ID = 'a'

/** Durable ports, as those of a browser, that ask a fabricated storage manager to keep them. */
function portsAsking(answers: FakeStorageAnswers = {}) {
  const storage = fakeStorage(answers)
  const requestLastingStorage = createLastingStorageRequest(storage.host)
  const ports: TestPorts = { ...createTestPorts({ durable: true }), requestLastingStorage }
  return { ports, storage }
}

/** A new project of the browser store, not saved yet. */
async function newProject(ports: TestPorts) {
  return handleOf(await createNewProject(ports, undefined, soundProject))
}

/** Saves through the handle, which must succeed, and lets what follows the save run. */
async function saveNow(handle: Awaited<ReturnType<typeof newProject>>): Promise<void> {
  expect(await handle.save()).toEqual({ ok: true })
  await settle()
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('the first save into the browser store', () => {
  it('of a new project asks the browser to keep the storage, and nothing asks before it', async () => {
    const { ports, storage } = portsAsking()
    const handle = await newProject(ports)
    await settle()
    expect(storage.persisted).not.toHaveBeenCalled()
    expect(storage.persist).not.toHaveBeenCalled()

    await saveNow(handle)

    expect(storage.persist).toHaveBeenCalledTimes(1)
  })

  it('of an edit to a stored project asks, and opening the project does not', async () => {
    const { ports, storage } = portsAsking()
    await placeDocument(ports, STORED_ID, currentBytes())
    const handle = await openOrThrow(ports, workspaceRequest(STORED_ID))
    await settle()
    expect(storage.persist).not.toHaveBeenCalled()

    rename(handle, 'Edited')
    await vi.advanceTimersByTimeAsync(DEFAULT_AUTOSAVE_DELAY_MS)
    await settle()

    expect(handle.saveStatus()).toBe('saved')
    expect(storage.persist).toHaveBeenCalledTimes(1)
  })

  it('of an imported project file asks', async () => {
    const { ports, storage } = portsAsking()

    handleOf(await importFile(ports, undefined, { name: 'house.json', bytes: currentBytes() }))
    await settle()

    expect((await ports.workspace.list()).length).toBe(1)
    expect(storage.persist).toHaveBeenCalledTimes(1)
  })

  it('of a restore of a recovery copy asks, and opening the project does not', async () => {
    const { ports, storage } = portsAsking()
    await placeDocument(ports, PROJECT_ID, currentBytes())
    const handle = await openOrThrow(ports, workspaceRequest(PROJECT_ID))
    await snapshotRecovered(handle)
    await settle()
    expect(storage.persist).not.toHaveBeenCalled()

    handleOf(await restoreSnapshot(handle))
    await settle()

    expect(storage.persist).toHaveBeenCalledTimes(1)
  })

  it('is the only one that asks: not a later save, nor the save of a second project', async () => {
    const { ports, storage } = portsAsking()
    const first = await newProject(ports)
    await saveNow(first)

    rename(first, 'Edited')
    await saveNow(first)
    const second = handleOf(await createNewProject(ports, first, soundProject))
    await saveNow(second)

    expect(storage.persist).toHaveBeenCalledTimes(1)
  })

  it('is one that succeeds: a failed save does not ask', async () => {
    const { ports, storage } = portsAsking()
    const handle = await newProject(ports)
    vi.spyOn(ports.workspace, 'save').mockRejectedValueOnce(new Error('disk full'))

    expect(await handle.save()).toEqual({ ok: false, message: 'disk full' })
    await settle()
    expect(storage.persisted).not.toHaveBeenCalled()
    expect(storage.persist).not.toHaveBeenCalled()
    await saveNow(handle)

    expect(storage.persist).toHaveBeenCalledTimes(1)
  })

  it('is not a save into a picked folder', async () => {
    const { ports, storage } = portsAsking()
    const directory = new InMemoryDirectory()
    await directory.writeFile(DOCUMENT_FILE, currentBytes())
    pickFolder(ports, directory)
    const inFolder = handleOf(await openFolder(ports, undefined))
    rename(inFolder, 'Edited in the folder')
    await saveNow(inFolder)
    expect(storage.persisted).not.toHaveBeenCalled()
    expect(storage.persist).not.toHaveBeenCalled()

    await saveNow(handleOf(await createNewProject(ports, inFolder, soundProject)))

    expect(storage.persist).toHaveBeenCalledTimes(1)
  })
})

describe('a save while the browser is asked to keep the storage', () => {
  it.each<[string, FakeStorageAnswers]>([
    ['never says whether the storage lasts', { persisted: noAnswer }],
    ['never answers the request', { persist: noAnswer }],
    ['rejects the request', { persist: () => Promise.reject(new Error('not allowed here')) }],
    ['says no', { persist: () => Promise.resolve(false) }],
  ])('succeeds when the browser %s', async (_how, answers) => {
    const { ports, storage } = portsAsking(answers)
    const handle = await newProject(ports)

    const saved = follow(handle.save())
    await settle()

    expect(saved()).toEqual({ status: 'resolved', outcome: { ok: true } })
    expect(handle.saveStatus()).toBe('saved')
    expect(storage.persisted).toHaveBeenCalledTimes(1)
    expect(console.error).not.toHaveBeenCalled()
    expect(console.warn).not.toHaveBeenCalled()
  })
})
