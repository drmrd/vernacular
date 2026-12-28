import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { currentBytes } from '../../tests/storage/conformance/conformance-documents'
import { DEFAULT_AUTOSAVE_DELAY_MS } from '../autosave/create-autosave'
import { settle } from '../autosave/save-gate-test-kit'
import { switchProject } from '../flows/switch-project'
import { failSnapshotWrites } from './failed-snapshot-test-kit'
import { AUTOSAVE_PATH, PROJECT_ID, namesIn, textOf } from './handle-refused-snapshots-test-kit'
import {
  createTestPorts,
  failSaves,
  handleOf,
  openOrThrow,
  placeDocument,
  rename,
  storedName,
  workspaceRequest,
} from './handle-test-kit'
import type { TestPorts } from './handle-test-kit'
import type { DocumentHandle } from './handle-types'

const OTHER_ID = 'b'
const NEW_NAME = 'Edited while no recovery copy can be written'

let consoleError: ReturnType<typeof vi.spyOn>

/** Durable ports with the stored project `a`, and a handle on it. */
async function openStored() {
  const ports = createTestPorts({ durable: true })
  await placeDocument(ports, PROJECT_ID, currentBytes())
  const handle = await openOrThrow(ports, workspaceRequest(PROJECT_ID))
  return { ports, handle }
}

/** Renames the project and saves it; gives the outcome of the save. */
function renameAndSave(handle: DocumentHandle, name: string) {
  rename(handle, name)
  return handle.save()
}

/** Every file of the recovery copies of the project `a`, by name and text. */
async function autosaveFiles(ports: TestPorts) {
  const names = await namesIn(ports.root, AUTOSAVE_PATH)
  return Promise.all(
    names.map(async (name) => ({
      name,
      text: textOf(await ports.root.readFile(`${AUTOSAVE_PATH}/${name}`)),
    })),
  )
}

/** Each way to store an edit besides `save()`; gives whether the handle accepted the write. */
const OTHER_WRITES: [string, (ports: TestPorts, handle: DocumentHandle) => Promise<boolean>][] = [
  [
    'the autosave timer',
    async (_ports, handle) => {
      await vi.advanceTimersByTimeAsync(DEFAULT_AUTOSAVE_DELAY_MS)
      await settle()
      return handle.saveStatus() === 'saved'
    },
  ],
  ['a flush', async (_ports, handle) => (await handle.flush()).ok],
  ['a close', async (_ports, handle) => (await handle.close()).ok],
  [
    'a switch to another project',
    async (ports, handle) => {
      const result = await switchProject(ports, handle, workspaceRequest(OTHER_ID))
      return handleOf(result).id === OTHER_ID
    },
  ],
]

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('a save while recovery snapshots cannot be written', () => {
  it('stores the edit of the user and reads as saved', async () => {
    const { ports, handle } = await openStored()
    failSnapshotWrites(ports)

    const saved = await renameAndSave(handle, NEW_NAME)

    expect({ saved, status: handle.saveStatus() }).toEqual({
      saved: { ok: true },
      status: 'saved',
    })
    expect(await storedName(ports.workspace, PROJECT_ID)).toBe(NEW_NAME)
  })

  it.each(OTHER_WRITES)('%s stores the edit', async (_name, write) => {
    const { ports, handle } = await openStored()
    await placeDocument(ports, OTHER_ID, currentBytes())
    failSnapshotWrites(ports)
    rename(handle, NEW_NAME)

    const accepted = await write(ports, handle)

    const stored = await storedName(ports.workspace, PROJECT_ID)
    expect({ accepted, stored }).toEqual({ accepted: true, stored: NEW_NAME })
  })

  it('gives the failure of the store when the save fails too, and a close leaves the handle open', async () => {
    const { ports, handle } = await openStored()
    failSnapshotWrites(ports)
    failSaves(ports.workspace)

    const saved = await renameAndSave(handle, NEW_NAME)
    const status = handle.saveStatus()
    const closed = await handle.close()

    expect({ saved, status, closed: closed.ok }).toEqual({
      saved: { ok: false, message: 'disk full' },
      status: 'error',
      closed: false,
    })
    expect(await ports.locks.heldIds()).toContain(PROJECT_ID)
  })

  it('logs the error of the snapshot once for each write', async () => {
    const { ports, handle } = await openStored()
    const { error } = failSnapshotWrites(ports)
    const logged = () =>
      consoleError.mock.calls.flat().filter((value: unknown) => value === error).length

    const first = await renameAndSave(handle, 'The first edit')
    const afterTheFirst = logged()
    const second = await renameAndSave(handle, 'The second edit')

    expect({ first, afterTheFirst, second, afterTheSecond: logged() }).toEqual({
      first: { ok: true },
      afterTheFirst: 1,
      second: { ok: true },
      afterTheSecond: 2,
    })
  })

  it('stores the edit when the recovery copies can no longer be listed', async () => {
    const { ports, handle } = await openStored()
    const list = ports.root.list.bind(ports.root)
    ports.root.list = (prefix) =>
      prefix.startsWith(AUTOSAVE_PATH)
        ? Promise.reject(new Error('the directory cannot be listed'))
        : list(prefix)

    const saved = await renameAndSave(handle, NEW_NAME)

    expect(saved).toEqual({ ok: true })
    expect(await storedName(ports.workspace, PROJECT_ID)).toBe(NEW_NAME)
  })

  it('stores the edit and frees the lock at a close when the index cannot be written either', async () => {
    const { ports, handle } = await openStored()
    failSnapshotWrites(ports)
    ports.index.put = () => Promise.reject(new Error('the index cannot be written'))

    const saved = await renameAndSave(handle, NEW_NAME)
    const closed = await handle.close()

    expect({ saved, closed }).toEqual({ saved: { ok: true }, closed: { ok: true } })
    expect(await ports.locks.heldIds()).not.toContain(PROJECT_ID)
  })
})

describe('the old snapshots of a write whose snapshot failed', () => {
  it('stay as they were, until a write in which everything works', async () => {
    const { ports, handle } = await openStored()
    const realSave = ports.workspace.save.bind(ports.workspace)
    failSaves(ports.workspace)
    await renameAndSave(handle, 'Kept only in the snapshot')
    ports.workspace.save = realSave
    const before = await autosaveFiles(ports)
    const failing = failSnapshotWrites(ports)

    const saved = await renameAndSave(handle, NEW_NAME)
    const after = await autosaveFiles(ports)
    failing.stop()
    await renameAndSave(handle, 'Written with its recovery copy')

    expect(before).toHaveLength(2)
    expect({ saved, after }).toEqual({ saved: { ok: true }, after: before })
    expect(await ports.workspace.snapshots(PROJECT_ID).isRecoverable()).toBe(false)
  })
})
