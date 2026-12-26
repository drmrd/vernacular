import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { gateSaves, settle } from '../autosave/save-gate-test-kit'
import { openOrThrow, rename, storedName, workspaceRequest } from '../handle/handle-test-kit'
import { FIRST_ID } from './card-flows-test-kit'
import { deleteProject } from './delete-project'
import {
  EMPTY_LIBRARY,
  expectNothingLeftOfTheFirstProject,
  sharedScenario,
} from './delete-project-test-kit'

const UNSAVED_NAME = 'Edited, not yet stored'
const request = (id: string) => ({ id, libraryHashes: EMPTY_LIBRARY })

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('a delete that meets a close of the same project', () => {
  it('removes nothing, and works on a second try', async () => {
    const { ports } = await sharedScenario()
    const handle = await openOrThrow(ports, workspaceRequest(FIRST_ID))
    const gate = gateSaves(ports.workspace)
    rename(handle, UNSAVED_NAME)
    const removal = vi.spyOn(ports.workspace, 'delete')

    const closing = handle.close()
    await settle()
    const deleting = deleteProject(ports, handle, request(FIRST_ID))
    await settle()
    gate.endOldestSave()

    expect(await closing).toEqual({ ok: true })
    expect(await deleting).toEqual({
      ok: false,
      failure: { kind: 'flush-failed' },
      currentClosed: false,
    })
    expect(removal).not.toHaveBeenCalled()
    expect(await storedName(ports.workspace, FIRST_ID)).toBe(UNSAVED_NAME)
    expect([...ports.lockRegistry]).toEqual([])

    const retried = await deleteProject(ports, undefined, request(FIRST_ID))

    expect(retried).toMatchObject({ ok: true })
    await expectNothingLeftOfTheFirstProject(ports)
  })
})
