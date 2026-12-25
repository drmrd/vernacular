import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_AUTOSAVE_DELAY_MS } from '../autosave/create-autosave'
import { gateSaves, settle } from '../autosave/save-gate-test-kit'
import {
  failSaves,
  openOrThrow,
  rename,
  settlementOf,
  storedName,
  workspaceRequest,
} from '../handle/handle-test-kit'
import type { TestPorts } from '../handle/handle-test-kit'
import type { HandleNotice } from '../handle/handle-types'
import { listProjectCards } from '../projects/project-cards'
import { FIRST_ID, SECOND_ID, storedBytesOf } from './card-flows-test-kit'
import { deleteProject } from './delete-project'
import {
  EMPTY_LIBRARY,
  STEPS_OF_A_DELETE,
  everythingStored,
  expectOnlyRecoveryFilesAdded,
  failOnce,
  fillStorageUntilADelete,
  inOrder,
  poolHashes,
  sharedScenario,
} from './delete-project-test-kit'

const UNSAVED_NAME = 'Edited, not yet stored'
const request = (id: string) => ({ id, libraryHashes: EMPTY_LIBRARY })

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

const unavailable = (error: Error, currentClosed = false) => ({
  ok: false,
  failure: { kind: 'storage-unavailable', message: expect.stringContaining(error.message) },
  currentClosed,
})

/** Long enough for every autosave that was waiting to have run. */
async function letTheTimersRun(): Promise<void> {
  await vi.advanceTimersByTimeAsync(DEFAULT_AUTOSAVE_DELAY_MS * 2)
  await settle()
}

/** The open first project with a change that no save can store. */
async function openFirstWithUnsavableChange() {
  const { ports } = await sharedScenario()
  const handle = await openOrThrow(ports, workspaceRequest(FIRST_ID))
  rename(handle, UNSAVED_NAME)
  failSaves(ports.workspace)
  return { ports, handle }
}

async function expectNothingLeftOfTheFirstProject(ports: TestPorts): Promise<void> {
  expect((await ports.workspace.storedFiles(FIRST_ID)).size).toBe(0)
  expect(await ports.index.get(FIRST_ID)).toBeUndefined()
}

describe('a delete when the open project cannot be saved', () => {
  it('deletes another project, keeps the open one, and stores its change once there is room', async () => {
    const { ports } = await sharedScenario({ durable: true })
    const handle = await openOrThrow(ports, workspaceRequest(SECOND_ID))
    rename(handle, UNSAVED_NAME)
    fillStorageUntilADelete(ports.workspace)

    const result = await deleteProject(ports, handle, request(FIRST_ID))
    await settle()

    expect(result).toMatchObject({ ok: true, currentClosed: false })
    await expectNothingLeftOfTheFirstProject(ports)
    expect([...ports.lockRegistry]).toEqual([SECOND_ID])
    expect(await storedName(ports.workspace, SECOND_ID)).toBe(UNSAVED_NAME)
    expect(handle.saveStatus()).toBe('saved')
    await handle.close()
  })

  it('deletes the open project with its unsaved change, and nothing writes it back', async () => {
    const { ports, handle } = await openFirstWithUnsavableChange()

    const result = await deleteProject(ports, handle, request(FIRST_ID))
    const saves = vi.fn(ports.workspace.save.bind(ports.workspace))
    ports.workspace.save = saves
    await letTheTimersRun()

    expect(result).toMatchObject({ ok: true, currentClosed: true })
    expect(saves).not.toHaveBeenCalled()
    expect((await handle.save()).ok).toBe(false)
    await expectNothingLeftOfTheFirstProject(ports)
    expect([...ports.lockRegistry]).toEqual([])
  })

  it('refuses an edit of the deleted project afterwards, as a closed handle does', async () => {
    const { ports, handle } = await openFirstWithUnsavableChange()
    const notices: HandleNotice[] = []
    handle.onNotice((notice) => notices.push(notice))

    await deleteProject(ports, handle, request(FIRST_ID))
    rename(handle, 'Edited after the delete')

    expect(handle.session.getProject().meta.name).toBe(UNSAVED_NAME)
    expect(notices).toEqual(['edit-refused-after-close'])
  })

  it('waits for a save of the open project that runs, and nothing appears under its id', async () => {
    const { ports } = await sharedScenario()
    const handle = await openOrThrow(ports, workspaceRequest(FIRST_ID))
    const gate = gateSaves(ports.workspace)
    rename(handle, UNSAVED_NAME)
    const saving = handle.save()
    await settle()
    failSaves(ports.workspace)
    const removal = vi.spyOn(ports.workspace, 'delete')

    const deleting = deleteProject(ports, handle, request(FIRST_ID))
    const settlement = settlementOf(deleting)
    await settle()

    expect(gate.started()).toBe(1)
    expect(settlement().status).toBe('pending')
    expect(removal).not.toHaveBeenCalled()
    gate.endOldestSave(new Error('disk full'))
    expect(await deleting).toMatchObject({ ok: true, currentClosed: true })
    await saving
    await letTheTimersRun()
    await expectNothingLeftOfTheFirstProject(ports)
  })

  it('waits for a save that starts while the delete hands over, so that it brings nothing back', async () => {
    const { ports } = await sharedScenario()
    const handle = await openOrThrow(ports, workspaceRequest(FIRST_ID))
    const gate = gateSaves(ports.workspace)
    rename(handle, UNSAVED_NAME)
    const saving = handle.save()
    await settle()
    const removal = vi.spyOn(ports.workspace, 'delete')

    const deleting = deleteProject(ports, handle, request(FIRST_ID))
    const settlement = settlementOf(deleting)
    rename(handle, `${UNSAVED_NAME} again`)
    const savingAgain = handle.save()
    await settle()
    gate.endOldestSave(new Error('disk full'))
    await settle()

    expect(gate.started()).toBe(2)
    expect(settlement().status).toBe('pending')
    expect(removal).not.toHaveBeenCalled()
    gate.endOldestSave()
    expect(await deleting).toMatchObject({ ok: true, currentClosed: true })
    await Promise.all([saving, savingAgain])
    await letTheTimersRun()
    await expectNothingLeftOfTheFirstProject(ports)
    expect([...ports.lockRegistry]).toEqual([])
  })

  it('says that the storage is unavailable when the removal fails, and changes no stored file', async () => {
    const { ports, handle } = await openFirstWithUnsavableChange()
    const error = failOnce(ports, 'removeDocument')
    const before = await everythingStored(ports)

    const result = await deleteProject(ports, handle, request(FIRST_ID))
    await letTheTimersRun()

    expect(result).toEqual(unavailable(error, true))
    await expectOnlyRecoveryFilesAdded(ports, before, FIRST_ID)
    expect([...ports.lockRegistry]).toEqual([])
  })
})

describe('a delete that fails part way never removes more', () => {
  it('a failed removal of the document keeps the record and every asset', async () => {
    const { ports, only, shared } = await sharedScenario()
    const error = failOnce(ports, 'removeDocument')

    const result = await deleteProject(ports, undefined, request(FIRST_ID))

    expect(result).toEqual(unavailable(error))
    expect(await ports.index.get(FIRST_ID)).toBeDefined()
    expect(await poolHashes(ports)).toEqual(inOrder([only, shared]))
  })

  it('a failed removal of the record removes no asset', async () => {
    const { ports, only, shared } = await sharedScenario()
    const error = failOnce(ports, 'removeRecord')

    const result = await deleteProject(ports, undefined, request(FIRST_ID))

    expect(result).toEqual(unavailable(error))
    expect(await poolHashes(ports)).toEqual(inOrder([only, shared]))
  })

  it('the next read of the cards drops the record of a project whose document is gone', async () => {
    const { ports } = await sharedScenario()
    failOnce(ports, 'removeRecord')
    await deleteProject(ports, undefined, request(FIRST_ID))

    const cards = await listProjectCards(ports)

    expect((await ports.workspace.storedFiles(FIRST_ID)).size).toBe(0)
    expect(cards.map((card) => card.id)).toEqual([SECOND_ID])
    expect(await ports.index.get(FIRST_ID)).toBeUndefined()
  })

  it('a failed removal of an asset leaves the files of every other project identical', async () => {
    const { ports, shared } = await sharedScenario()
    const before = await storedBytesOf(ports, [SECOND_ID])
    const error = failOnce(ports, 'removeAssets')

    const result = await deleteProject(ports, undefined, request(FIRST_ID))

    expect(result).toEqual(unavailable(error))
    expect(await storedBytesOf(ports, [SECOND_ID])).toEqual(before)
    expect(await poolHashes(ports)).toContain(shared)
  })

  it.each(['removeDocument', 'removeRecord', 'removeAssets'] as const)(
    'the lock is free after a delete that failed at the step %s',
    async (step) => {
      const { ports } = await sharedScenario()
      failOnce(ports, step)

      const result = await deleteProject(ports, undefined, request(FIRST_ID))

      expect(result.ok).toBe(false)
      expect([...ports.lockRegistry]).toEqual([])
    },
  )
})

describe('a delete when a read fails', () => {
  it('a failed read of the stored projects removes nothing', async () => {
    const { ports } = await sharedScenario()
    const before = await everythingStored(ports)
    const error = failOnce(ports, 'listStore')

    const result = await deleteProject(ports, undefined, request(FIRST_ID))

    expect(result).toEqual(unavailable(error))
    expect(await everythingStored(ports)).toEqual(before)
    expect([...ports.lockRegistry]).toEqual([])
  })

  it('a failed read of the index removes nothing', async () => {
    const { ports } = await sharedScenario()
    const before = await everythingStored(ports)
    const error = failOnce(ports, 'readIndex')

    const result = await deleteProject(ports, undefined, request(FIRST_ID))

    expect(result).toEqual(unavailable(error))
    expect(await everythingStored(ports)).toEqual(before)
    expect([...ports.lockRegistry]).toEqual([])
  })
})

describe('a delete when a port throws', () => {
  it('a lock that throws gives storage-unavailable and removes nothing', async () => {
    const { ports } = await sharedScenario()
    const before = await everythingStored(ports)
    const error = failOnce(ports, 'takeLock')

    const result = await deleteProject(ports, undefined, request(FIRST_ID))

    expect(result).toEqual(unavailable(error))
    expect(await everythingStored(ports)).toEqual(before)
  })

  it.each(STEPS_OF_A_DELETE)('the flow resolves when the step %s throws', async (step) => {
    const { ports } = await sharedScenario()
    const error = failOnce(ports, step)

    await expect(deleteProject(ports, undefined, request(FIRST_ID))).resolves.toEqual(
      unavailable(error),
    )
  })
})
