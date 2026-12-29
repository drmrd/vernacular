import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { currentBytes } from '../../tests/storage/conformance/conformance-documents'
import { AUTOSAVE_PATH, PROJECT_ID, namesIn } from './handle-refused-snapshots-test-kit'
import {
  DOCUMENT_FILE,
  createTestPorts,
  openOrThrow,
  placeDocument,
  rename,
  storedName,
  workspaceRequest,
} from './handle-test-kit'
import type { TestPorts } from './handle-test-kit'
import type { DocumentHandle } from './handle-types'
import { limitRoom } from './limited-room-test-kit'

const NAME_BEFORE = 'Saved with room to spare'
const FIRST_EDIT = 'The first edit with little room'
const SECOND_EDIT = 'The second edit with little room'

/** Free room, counted in plan files. */
const HALF_A_PLAN_FILE = 0.5
const ONE_AND_A_HALF_PLAN_FILES = 1.5
const THREE_AND_A_HALF_PLAN_FILES = 3.5

/** Renames the project and saves it; gives the outcome of the save. */
function renameAndSave(handle: DocumentHandle, name: string) {
  rename(handle, name)
  return handle.save()
}

/** The number of bytes of the stored plan file of the project `a`. */
async function planFileLength(ports: TestPorts): Promise<number> {
  const length = await ports.root.byteLengthOf(`${PROJECT_ID}/${DOCUMENT_FILE}`)
  if (length === undefined) throw new Error('Expected a stored plan file')
  return length
}

/** A handle on the stored project `a`, saved once, and then free room for `planFiles` of it. */
async function openWithRoomFor(planFiles: number) {
  const ports = createTestPorts({ durable: true })
  await placeDocument(ports, PROJECT_ID, currentBytes())
  const handle = await openOrThrow(ports, workspaceRequest(PROJECT_ID))
  await renameAndSave(handle, NAME_BEFORE)
  limitRoom(ports, Math.floor((await planFileLength(ports)) * planFiles))
  return { ports, handle }
}

/** Renames and saves the project, and gives all that the save left behind. */
async function saveAndLook(ports: TestPorts, handle: DocumentHandle, name: string) {
  const saved = await renameAndSave(handle, name)
  return {
    saved,
    status: handle.saveStatus(),
    stored: await storedName(ports.workspace, PROJECT_ID),
    recoveryCopies: await namesIn(ports.root, AUTOSAVE_PATH),
  }
}

/** What a save that works leaves behind. */
function savedAs(name: string) {
  return { saved: { ok: true }, status: 'saved', stored: name, recoveryCopies: [] }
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

describe('a save with little free room', () => {
  it('stores each edit when the plan file fits and a second recovery snapshot does not', async () => {
    const { ports, handle } = await openWithRoomFor(ONE_AND_A_HALF_PLAN_FILES)

    const first = await saveAndLook(ports, handle, FIRST_EDIT)
    const second = await saveAndLook(ports, handle, SECOND_EDIT)

    expect([first, second]).toEqual([savedAs(FIRST_EDIT), savedAs(SECOND_EDIT)])
    expect(console.error).toHaveBeenCalledTimes(2)
  })

  it('gives the failure of the store and keeps the old project when the plan file does not fit', async () => {
    const { ports, handle } = await openWithRoomFor(HALF_A_PLAN_FILE)

    const left = await saveAndLook(ports, handle, FIRST_EDIT)

    expect(left).toEqual({
      saved: { ok: false, message: 'the storage is full' },
      status: 'error',
      stored: NAME_BEFORE,
      recoveryCopies: [],
    })
  })

  it('stores the edit and leaves nothing to recover when the snapshots and the plan file fit', async () => {
    const { ports, handle } = await openWithRoomFor(THREE_AND_A_HALF_PLAN_FILES)

    const left = await saveAndLook(ports, handle, FIRST_EDIT)

    expect(left).toEqual(savedAs(FIRST_EDIT))
    expect(await ports.workspace.snapshots(PROJECT_ID).isRecoverable()).toBe(false)
    expect(console.error).not.toHaveBeenCalled()
  })
})
