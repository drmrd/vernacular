import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { currentBytes } from '../../tests/storage/conformance/conformance-documents'
import {
  AUTOSAVE_PATH,
  PROJECT_ID,
  RECOVERED_PREFIX,
  ROLLING_PREFIX,
  autosaveNames,
  namesIn,
  openProject,
  writeReadableCopy,
} from './handle-refused-snapshots-test-kit'
import {
  DOCUMENT_FILE,
  createTestPorts,
  failSaves,
  placeDocument,
  rename,
  storedName,
} from './handle-test-kit'
import type { TestPorts } from './handle-test-kit'
import type { DocumentHandle } from './handle-types'
import { limitRoom } from './limited-room-test-kit'

const NAME_BEFORE = 'Saved with room to spare'
const FIRST_EDIT = 'The first edit with little room'
const SECOND_EDIT = 'The second edit with little room'
const SESSION_START_PATH = `${AUTOSAVE_PATH}/session-start.json`

/** Free room, counted in plan files. */
const HALF_A_PLAN_FILE = 0.5
const TWO_AND_A_HALF_PLAN_FILES = 2.5

/** Renames the project and saves it; gives all that the save left behind. */
async function saveAndLook(ports: TestPorts, handle: DocumentHandle, name: string) {
  rename(handle, name)
  const saved = await handle.save()
  return {
    saved,
    status: handle.saveStatus(),
    stored: await storedName(ports.workspace, PROJECT_ID),
  }
}

/** What a save that works leaves behind. */
function savedAs(name: string) {
  return { saved: { ok: true }, status: 'saved', stored: name }
}

/** Limits the free room of `ports` to this many of the stored plan file. */
async function limitRoomTo(ports: TestPorts, planFiles: number): Promise<void> {
  const length = await ports.root.byteLengthOf(`${PROJECT_ID}/${DOCUMENT_FILE}`)
  if (length === undefined) throw new Error('Expected a stored plan file')
  limitRoom(ports, Math.floor(length * planFiles))
}

/** Durable ports with the stored project `a`. */
async function durablePorts(): Promise<TestPorts> {
  const ports = createTestPorts({ durable: true })
  await placeDocument(ports, PROJECT_ID, currentBytes())
  return ports
}

/** A handle on the stored project `a`, saved once. */
async function openAndSave() {
  const ports = await durablePorts()
  const handle = await openProject(ports)
  await saveAndLook(ports, handle, NAME_BEFORE)
  return { ports, handle }
}

/** The stored project `a` with the recovery copy that a crash left behind. */
async function durablePortsAfterACrash(): Promise<TestPorts> {
  const ports = await durablePorts()
  await writeReadableCopy(ports)
  return ports
}

/** The name and the bytes of the one recovered copy in the folder of `a`. */
async function onlyRecoveredCopy(ports: TestPorts) {
  const [name, ...others] = await autosaveNames(ports, RECOVERED_PREFIX)
  if (name === undefined || others.length > 0) throw new Error('Expected one recovered copy')
  return { name, bytes: await ports.root.readFile(`${AUTOSAVE_PATH}/${name}`) }
}

/**
 * A handle that leaves its snapshots, because there is no room to set the crash copy aside, after
 * it has saved one edit. `crashCopy` holds the bytes of that copy.
 */
async function saveWithSnapshotsLeft() {
  const ports = await durablePortsAfterACrash()
  const [snapshot] = await autosaveNames(ports, ROLLING_PREFIX)
  const crashCopy = await ports.root.readFile(`${AUTOSAVE_PATH}/${snapshot}`)
  await limitRoomTo(ports, HALF_A_PLAN_FILE)
  const handle = await openProject(ports)
  const left = await saveAndLook(ports, handle, FIRST_EDIT)
  return { ports, handle, left, crashCopy, snapshot }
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

describe('a save that takes its room from the spare recovery files', () => {
  it('stores each edit when two recovery snapshots leave no room for the plan file', async () => {
    const { ports, handle } = await openAndSave()
    await limitRoomTo(ports, TWO_AND_A_HALF_PLAN_FILES)

    for (const name of [FIRST_EDIT, SECOND_EDIT]) {
      expect(await saveAndLook(ports, handle, name)).toEqual(savedAs(name))
      expect(await namesIn(ports.root, AUTOSAVE_PATH)).toEqual([])
      expect(handle.recoveryCopyMissing()).toBe(false)
    }
    expect(console.error).not.toHaveBeenCalled()
  })

  it('frees a project that was left with a session-start copy and no room', async () => {
    const { ports, handle } = await openAndSave()
    await ports.root.writeFile(SESSION_START_PATH, currentBytes())
    await limitRoomTo(ports, HALF_A_PLAN_FILE)

    for (const name of [FIRST_EDIT, SECOND_EDIT]) {
      expect(await saveAndLook(ports, handle, name)).toEqual(savedAs(name))
      expect(await namesIn(ports.root, AUTOSAVE_PATH)).toEqual([])
      expect(handle.recoveryCopyMissing()).toBe(true)
    }
  })

  it('keeps every recovery file when the save fails for another reason', async () => {
    const { ports, handle } = await openAndSave()
    const log: string[] = []
    failSaves(ports.workspace, log)
    rename(handle, FIRST_EDIT)

    const saved = await handle.save()

    expect(saved).toEqual({ ok: false, message: 'disk full' })
    expect(log).toEqual([`save:${PROJECT_ID}`])
    expect(await namesIn(ports.root, AUTOSAVE_PATH)).toEqual([
      'session-start.json',
      expect.stringMatching(/^snapshot-\d+\.json$/),
    ])
  })

  it('keeps the recovered copy of a crash and removes the other recovery files', async () => {
    const ports = await durablePortsAfterACrash()
    const handle = await openProject(ports)
    const recovered = await onlyRecoveredCopy(ports)
    await limitRoomTo(ports, HALF_A_PLAN_FILE)

    const left = await saveAndLook(ports, handle, FIRST_EDIT)

    expect(left).toEqual(savedAs(FIRST_EDIT))
    expect(await namesIn(ports.root, AUTOSAVE_PATH)).toEqual([recovered.name])
    expect(await onlyRecoveredCopy(ports)).toEqual(recovered)
  })
})

describe('a save with little room of a handle that leaves its snapshots', () => {
  it('takes its room from the session-start copy and keeps the crash copy', async () => {
    const { ports, left, crashCopy, snapshot } = await saveWithSnapshotsLeft()

    expect(left).toEqual(savedAs(FIRST_EDIT))
    expect(await namesIn(ports.root, AUTOSAVE_PATH)).toEqual([snapshot])
    expect(await ports.root.readFile(`${AUTOSAVE_PATH}/${snapshot}`)).toEqual(crashCopy)
    expect(await ports.workspace.snapshots(PROJECT_ID).isRecoverable()).toBe(true)
  })

  it('goes on saving after the next start, which sets the crash copy aside', async () => {
    const { ports, handle, left, crashCopy } = await saveWithSnapshotsLeft()
    expect(left).toEqual(savedAs(FIRST_EDIT))
    expect((await handle.close()).ok).toBe(true)

    const reopened = await openProject(ports)
    const recovered = await onlyRecoveredCopy(ports)

    expect(recovered.bytes).toEqual(crashCopy)
    for (const name of [NAME_BEFORE, SECOND_EDIT]) {
      expect(await saveAndLook(ports, reopened, name)).toEqual(savedAs(name))
      expect(await onlyRecoveredCopy(ports)).toEqual(recovered)
    }
  })
})
