import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { encodeDocument } from '../../core'
import {
  currentBytes,
  renamed,
  soundProject,
} from '../../tests/storage/conformance/conformance-documents'
import {
  AUTOSAVE_PATH,
  PROJECT_ID,
  READABLE_NAME,
  RECOVERED_PREFIX,
  autosaveNames,
  namesIn,
  openLeavingSnapshots,
  openProject,
  portsAfterACrash,
  writeReadableCopy,
} from '../handle/handle-refused-snapshots-test-kit'
import {
  createTestPorts,
  failSaves,
  handleOf,
  openOrThrow,
  placeDocument,
  rename,
  storedName,
  workspaceRequest,
} from '../handle/handle-test-kit'
import type { TestPorts } from '../handle/handle-test-kit'
import { limitRoom } from '../handle/limited-room-test-kit'
import { renameAndSave } from '../handle/recovery-copy-test-kit'
import {
  REFUSED_RESTORE,
  copyOf,
  keptCopies,
  onEachCopyWrite,
  planBytes,
} from './keep-stored-test-kit'
import { restoreSnapshot } from './restore-snapshot'
import { RECOVERED_NAME } from './restore-snapshot-test-kit'

const STORED_NAME = 'State at ten'
const LATER_NAME = 'Edited after the restore'
const SESSION_START_FILE = 'session-start.json'

/** Free room, counted in plan files. */
const HALF_A_PLAN_FILE = 0.5
const ONE_AND_A_HALF_PLAN_FILES = 1.5
const TWO_AND_A_HALF_PLAN_FILES = 2.5

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

/** The names and the bytes of the recovered copies of the project `a`. */
async function recoveredCopies(ports: TestPorts) {
  const names = await autosaveNames(ports, RECOVERED_PREFIX)
  return Promise.all(
    names.map(async (name) => ({
      name,
      bytes: await ports.root.readFile(`${AUTOSAVE_PATH}/${name}`),
    })),
  )
}

/**
 * Durable ports after a crash, and a handle that saved one edit, so that the plan file and the
 * recovered copy are left. The free room is then limited to this many plan files.
 */
async function openWithRoomFor(planFiles: number) {
  const ports = createTestPorts({ durable: true })
  await placeDocument(ports, PROJECT_ID, currentBytes())
  await writeReadableCopy(ports)
  const handle = await openProject(ports)
  await renameAndSave(handle, STORED_NAME)
  const recovered = await recoveredCopies(ports)
  const stored = await planBytes(ports)
  limitRoom(ports, Math.floor(stored.byteLength * planFiles))
  return { ports, handle, recovered, stored }
}

/** A handle that leaves its snapshots, after a crash that left no session-start copy. */
async function openLeavingWithoutSessionStart() {
  const ports = await portsAfterACrash()
  await ports.root.removeFile(`${AUTOSAVE_PATH}/${SESSION_START_FILE}`)
  const handle = await openLeavingSnapshots(ports)
  const before = await namesIn(ports.root, AUTOSAVE_PATH)
  return { ports, handle, before }
}

describe('a restore with room for the copy and not for the save after it', () => {
  it('is refused, leaves no file of its own, and the project goes on saving', async () => {
    const { ports, handle, recovered } = await openWithRoomFor(ONE_AND_A_HALF_PLAN_FILES)

    const result = await restoreSnapshot(handle)

    expect(result).toEqual(REFUSED_RESTORE)
    expect(await keptCopies(ports)).toEqual([])
    expect(await namesIn(ports.root, AUTOSAVE_PATH)).toEqual(recovered.map(({ name }) => name))
    expect(await recoveredCopies(ports)).toEqual(recovered)
    expect(await renameAndSave(handle, LATER_NAME)).toEqual({ ok: true })
    expect(await storedName(ports.workspace, PROJECT_ID)).toBe(LATER_NAME)
  })
})

describe('a save with no edit while the copy is written, with room for one save', () => {
  it('does not let the restore give up the room of the save after it', async () => {
    const { ports, handle, recovered } = await openWithRoomFor(ONE_AND_A_HALF_PLAN_FILES)
    onEachCopyWrite(ports, async (write) => {
      if (write === 1) await handle.save()
    })

    const result = await restoreSnapshot(handle)

    expect(result).toEqual(REFUSED_RESTORE)
    expect(await storedName(ports.workspace, PROJECT_ID)).toBe(STORED_NAME)
    expect(await recoveredCopies(ports)).toEqual(recovered)
    expect(await namesIn(ports.root, AUTOSAVE_PATH)).toEqual(recovered.map(({ name }) => name))
  })
})

describe('a save with no edit while the copy is written, with room for the copy and a save', () => {
  it('does not stop the restore, and the restored project goes on saving', async () => {
    const { ports, handle, stored } = await openWithRoomFor(TWO_AND_A_HALF_PLAN_FILES)
    onEachCopyWrite(ports, async (write) => {
      if (write === 1) await handle.save()
    })

    const restored = handleOf(await restoreSnapshot(handle))

    expect(await storedName(ports.workspace, PROJECT_ID)).toBe(READABLE_NAME)
    expect(restored.saveStatus()).toBe('saved')
    expect(await keptCopies(ports)).toEqual([await copyOf(stored)])
    expect(await renameAndSave(restored, LATER_NAME)).toEqual({ ok: true })
  })
})

describe('a restore with room for the copy and for the save after it', () => {
  it('stores the restored project, keeps the replaced one, and goes on saving', async () => {
    const { ports, handle, stored } = await openWithRoomFor(TWO_AND_A_HALF_PLAN_FILES)

    const restored = handleOf(await restoreSnapshot(handle))

    expect(await storedName(ports.workspace, PROJECT_ID)).toBe(READABLE_NAME)
    expect(restored.saveStatus()).toBe('saved')
    expect(await keptCopies(ports)).toEqual([await copyOf(stored)])
    expect(await renameAndSave(restored, LATER_NAME)).toEqual({ ok: true })
    expect(await storedName(ports.workspace, PROJECT_ID)).toBe(LATER_NAME)
  })
})

describe('a restore whose second copy fails', () => {
  it('removes the session-start copy that its first run wrote', async () => {
    const { ports, handle, before } = await openLeavingWithoutSessionStart()
    const writes = onEachCopyWrite(ports, (write) => {
      if (write === 1) rename(handle, LATER_NAME)
      else throw new Error('the storage is full')
    })

    const result = await restoreSnapshot(handle)

    expect(result).toEqual(REFUSED_RESTORE)
    expect(writes).toHaveLength(2)
    expect(before).not.toContain(SESSION_START_FILE)
    expect(await namesIn(ports.root, AUTOSAVE_PATH)).toEqual(before)
  })
})

describe('a restore whose write after the first copy fails', () => {
  it('gives flush-failed and removes the session-start copy that it wrote', async () => {
    const { ports, handle, before } = await openLeavingWithoutSessionStart()
    onEachCopyWrite(ports, () => {
      rename(handle, LATER_NAME)
      failSaves(ports.workspace)
    })

    const result = await restoreSnapshot(handle)

    expect(result).toEqual({ ok: false, failure: { kind: 'flush-failed' } })
    expect(before).not.toContain(SESSION_START_FILE)
    expect(await namesIn(ports.root, AUTOSAVE_PATH)).toEqual(before)
  })
})

describe('the session-start copy and a restore of a handle that leaves its snapshots', () => {
  it('stays as it was when it was there before a restore that is refused', async () => {
    const ports = await portsAfterACrash()
    const handle = await openLeavingSnapshots(ports)
    const path = `${AUTOSAVE_PATH}/${SESSION_START_FILE}`
    const before = {
      names: await namesIn(ports.root, AUTOSAVE_PATH),
      bytes: await ports.root.readFile(path),
    }
    onEachCopyWrite(ports, () => Promise.reject(new Error('the storage is full')))

    const result = await restoreSnapshot(handle)

    expect(result).toEqual(REFUSED_RESTORE)
    expect(before.names).toContain(SESSION_START_FILE)
    expect(await namesIn(ports.root, AUTOSAVE_PATH)).toEqual(before.names)
    expect(await ports.root.readFile(path)).toEqual(before.bytes)
  })

  it('stays after the restore that wrote it, when nothing else removes it', async () => {
    const { ports, handle, before } = await openLeavingWithoutSessionStart()

    handleOf(await restoreSnapshot(handle))

    expect(before).not.toContain(SESSION_START_FILE)
    expect(await namesIn(ports.root, AUTOSAVE_PATH)).toContain(SESSION_START_FILE)
  })
})

describe('a restore of a project that was never stored, with little room', () => {
  const RECOVERED_FILE = 'recovered-1000.json'

  it('holds no room and keeps no copy', async () => {
    const ports = createTestPorts()
    const { bytes } = encodeDocument(renamed(soundProject(), RECOVERED_NAME), undefined)
    await ports.root.writeFile(`${AUTOSAVE_PATH}/${RECOVERED_FILE}`, bytes)
    const request = { ...workspaceRequest(PROJECT_ID), create: soundProject }
    const handle = await openOrThrow(ports, request)
    limitRoom(ports, Math.floor(bytes.byteLength * HALF_A_PLAN_FILE))

    const restored = handleOf(await restoreSnapshot(handle))

    expect(restored.session.getProject().meta.name).toBe(RECOVERED_NAME)
    expect(restored.saveStatus()).toBe('error')
    expect(await keptCopies(ports)).toEqual([])
    expect(await namesIn(ports.root, AUTOSAVE_PATH)).toEqual([RECOVERED_FILE])
  })
})
