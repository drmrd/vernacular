import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { currentBytes, soundProject } from '../../tests/storage/conformance/conformance-documents'
import {
  AUTOSAVE_PATH,
  READABLE_NAME,
  namesIn,
  openProject,
  portsAfterACrash,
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
import { renameAndSave } from '../handle/recovery-copy-test-kit'
import {
  REFUSED_RESTORE,
  copyOf,
  keptCopies,
  onEachCopyWrite,
  planBytes,
  projectNameIn,
} from './keep-stored-test-kit'
import { restoreSnapshot } from './restore-snapshot'
import {
  PROJECT_ID,
  RECOVERED_NAME,
  openStored,
  snapshotRecovered,
} from './restore-snapshot-test-kit'

const STORED_NAME = 'State at ten'
const UNSAVED_NAME = 'Not saved when Restore ran'
const LATER_NAME = 'Edited after the refused restore'
const TEN_O_CLOCK = new Date('2026-03-02T10:00:00Z')
const ONE_O_CLOCK = new Date('2026-03-02T01:00:00Z')

let consoleError: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

/** A handle on a project stored under the stored name, with an older snapshot to restore. */
async function openStoredAtTen() {
  const opened = await openStored()
  await renameAndSave(opened.handle, STORED_NAME)
  await snapshotRecovered(opened.handle)
  return opened
}

describe('the stored project that a restore replaces', () => {
  it('is kept in the backups, byte for byte', async () => {
    const { ports, handle } = await openStoredAtTen()
    const before = await planBytes(ports)

    handleOf(await restoreSnapshot(handle))

    expect(await keptCopies(ports)).toEqual([await copyOf(before)])
    expect(await storedName(ports.workspace, PROJECT_ID)).toBe(RECOVERED_NAME)
  })

  it('is kept with the edit that was not saved when the restore ran', async () => {
    const { ports, handle } = await openStoredAtTen()
    rename(handle, UNSAVED_NAME)

    handleOf(await restoreSnapshot(handle))

    const kept = await keptCopies(ports)
    expect(kept.map(({ bytes }) => projectNameIn(bytes))).toEqual([UNSAVED_NAME])
  })

  it('is kept as another program wrote it after the open', async () => {
    const { ports, handle } = await openStoredAtTen()
    const foreign = new Uint8Array([...currentBytes(), ...new TextEncoder().encode('\n\n')])
    await placeDocument(ports, PROJECT_ID, foreign)

    handleOf(await restoreSnapshot(handle))

    expect(await keptCopies(ports)).toEqual([await copyOf(foreign)])
  })

  it('is kept also when a clock set back gives the recovery copy a later time', async () => {
    vi.setSystemTime(TEN_O_CLOCK)
    const ports = await portsAfterACrash()
    vi.setSystemTime(ONE_O_CLOCK)
    const handle = await openProject(ports)
    await renameAndSave(handle, STORED_NAME)
    expect(await handle.snapshots.restorableCopyTime()).toBe(TEN_O_CLOCK.getTime())
    const before = await planBytes(ports)

    handleOf(await restoreSnapshot(handle))

    expect(await keptCopies(ports)).toEqual([await copyOf(before)])
    expect(await storedName(ports.workspace, PROJECT_ID)).toBe(READABLE_NAME)
  })
})

/** A restore, of a project whose only recovery file is a recovered copy, that cannot keep it. */
async function restoreWithBackupsRefused() {
  const ports = await portsAfterACrash()
  const handle = await openProject(ports)
  await renameAndSave(handle, STORED_NAME)
  const error = new Error('the backups cannot be written')
  onEachCopyWrite(ports, () => Promise.reject(error))
  const before = {
    stored: await planBytes(ports),
    autosave: await namesIn(ports.root, AUTOSAVE_PATH),
  }
  return { ports, handle, error, before, result: await restoreSnapshot(handle) }
}

describe('a restore that cannot keep the stored project', () => {
  it('is refused with the fixed sentence, and logs the error of the store', async () => {
    const { result, error } = await restoreWithBackupsRefused()

    expect(result).toEqual(REFUSED_RESTORE)
    expect(consoleError.mock.calls.flat()).toContain(error)
  })

  it('leaves the stored project and the recovery files as they were', async () => {
    const { ports, handle, before } = await restoreWithBackupsRefused()

    expect(await planBytes(ports)).toEqual(before.stored)
    expect(await namesIn(ports.root, AUTOSAVE_PATH)).toEqual(before.autosave)
    expect(await handle.snapshots.isRecoverable()).toBe(true)
  })

  it('leaves the project open, with its lock, to be saved as before', async () => {
    const { ports, handle } = await restoreWithBackupsRefused()

    expect(await ports.locks.heldIds()).toEqual(new Set([PROJECT_ID]))
    expect(await renameAndSave(handle, LATER_NAME)).toEqual({ ok: true })
    expect(await storedName(ports.workspace, PROJECT_ID)).toBe(LATER_NAME)
  })
})

/** A handle on a new project that the store does not hold, with a copy to restore. */
async function openNeverStored() {
  const ports = createTestPorts()
  const request = { ...workspaceRequest(PROJECT_ID), create: soundProject }
  const handle = await openOrThrow(ports, request)
  await snapshotRecovered(handle)
  return { ports, handle }
}

/** A handle on a stored project whose plan file was emptied after the open. */
async function openWithEmptiedPlanFile() {
  const { ports, handle } = await openStored()
  await snapshotRecovered(handle)
  await placeDocument(ports, PROJECT_ID, new Uint8Array())
  return { ports, handle }
}

describe('a restore of a project with no plan file to keep', () => {
  it.each([
    ['it was never stored', openNeverStored],
    ['its plan file is empty', openWithEmptiedPlanFile],
  ])('keeps no copy and gives the restored document when %s', async (_case, open) => {
    const { ports, handle } = await open()

    const restored = handleOf(await restoreSnapshot(handle))

    expect(restored.session.getProject().meta.name).toBe(RECOVERED_NAME)
    expect(await keptCopies(ports)).toEqual([])
  })
})

describe('an edit that arrives while the stored project is copied', () => {
  const DURING_NAME = 'Edited while the copy was written'

  it('is kept in a second copy', async () => {
    const { ports, handle } = await openStoredAtTen()
    const writes = onEachCopyWrite(ports, (write) => {
      if (write === 1) rename(handle, DURING_NAME)
    })

    handleOf(await restoreSnapshot(handle))

    expect(writes.map(projectNameIn)).toEqual([STORED_NAME, DURING_NAME])
    expect(await keptCopies(ports)).toHaveLength(2)
  })

  it('is kept in a second copy when it was saved before the first copy ended', async () => {
    const { ports, handle } = await openStoredAtTen()
    let replaced: Uint8Array | undefined
    const writes = onEachCopyWrite(ports, async (write) => {
      if (write !== 1) return
      await renameAndSave(handle, DURING_NAME)
      replaced = await planBytes(ports)
    })

    handleOf(await restoreSnapshot(handle))

    expect(writes.map(projectNameIn)).toEqual([STORED_NAME, DURING_NAME])
    expect(writes.at(-1)).toEqual(replaced)
    expect(await keptCopies(ports)).toHaveLength(2)
  })
})

describe('a restore of an open project whose save fails', () => {
  it('gives flush-failed and keeps no copy', async () => {
    const { ports, handle } = await openStored()
    await snapshotRecovered(handle)
    rename(handle, UNSAVED_NAME)
    failSaves(ports.workspace)

    const result = await restoreSnapshot(handle)

    expect(result).toEqual({ ok: false, failure: { kind: 'flush-failed' } })
    expect(await keptCopies(ports)).toEqual([])
  })
})
