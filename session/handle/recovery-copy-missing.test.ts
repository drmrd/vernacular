import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { currentBytes } from '../../tests/storage/conformance/conformance-documents'
import { DEFAULT_AUTOSAVE_DELAY_MS } from '../autosave/create-autosave'
import { gateSaves, settle } from '../autosave/save-gate-test-kit'
import { restoreSnapshot } from '../flows/restore-snapshot'
import { failSnapshotWrites } from './failed-snapshot-test-kit'
import {
  PROJECT_ID,
  openLeavingSnapshots,
  openProject,
  writeReadableCopy,
} from './handle-refused-snapshots-test-kit'
import { createTestPorts, failSaves, handleOf, placeDocument, rename } from './handle-test-kit'
import type { DocumentHandle, SaveStatus } from './handle-types'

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

/** Durable ports with the stored project `a`. */
async function storedPorts() {
  const ports = createTestPorts({ durable: true })
  await placeDocument(ports, PROJECT_ID, currentBytes())
  return ports
}

/** Durable ports with the stored project `a`, and a handle on it. */
async function openStored() {
  const ports = await storedPorts()
  const handle = await openProject(ports)
  return { ports, handle }
}

/** Renames the project and saves it; gives the outcome of the save. */
function renameAndSave(handle: DocumentHandle, name: string) {
  rename(handle, name)
  return handle.save()
}

/** What the handle answered at one call of a listener. */
interface Heard {
  readonly status: SaveStatus
  readonly missing: boolean
}

/** What the handle answered at each call of a listener, from now on. */
function heardFrom(handle: DocumentHandle): Heard[] {
  const heard: Heard[] = []
  handle.subscribe(() =>
    heard.push({ status: handle.saveStatus(), missing: handle.recoveryCopyMissing() }),
  )
  return heard
}

/** The values that `recoveryCopyMissing()` changed to, as a listener heard them, from false. */
function changesOfTheAnswer(heard: Heard[]): boolean[] {
  const answers = heard.map((call) => call.missing)
  return answers.filter((missing, index) => missing !== (answers[index - 1] ?? false))
}

/** The calls at which the listener heard what it had heard at the call before. */
function callsWithNothingNew(heard: Heard[]): Heard[] {
  return heard.filter(
    (call, index) =>
      call.status === heard[index - 1]?.status && call.missing === heard[index - 1]?.missing,
  )
}

describe('whether the recovery copy of an open project is missing', () => {
  it('is false after an open, and after a save in which everything worked', async () => {
    const { handle } = await openStored()
    const afterTheOpen = handle.recoveryCopyMissing()
    const heard = heardFrom(handle)

    const saved = await renameAndSave(handle, 'Written with its recovery copy')

    expect({ afterTheOpen, saved, afterTheSave: handle.recoveryCopyMissing() }).toEqual({
      afterTheOpen: false,
      saved: { ok: true },
      afterTheSave: false,
    })
    expect(callsWithNothingNew(heard)).toEqual([])
  })

  it('is true by the time a save resolves whose snapshot failed', async () => {
    const { ports, handle } = await openStored()
    failSnapshotWrites(ports)

    const saved = await renameAndSave(handle, 'Saved without a recovery copy')

    expect({ saved, missing: handle.recoveryCopyMissing() }).toEqual({
      saved: { ok: true },
      missing: true,
    })
  })

  it('is true after a write of the autosave timer whose snapshot failed', async () => {
    const { ports, handle } = await openStored()
    failSnapshotWrites(ports)
    rename(handle, 'Stored by the timer')

    await vi.advanceTimersByTimeAsync(DEFAULT_AUTOSAVE_DELAY_MS)
    await settle()

    expect({ status: handle.saveStatus(), missing: handle.recoveryCopyMissing() }).toEqual({
      status: 'saved',
      missing: true,
    })
  })

  it('is true once the save resolves, also when an edit arrived during the write', async () => {
    const { ports, handle } = await openStored()
    failSnapshotWrites(ports)
    const gate = gateSaves(ports.workspace)
    rename(handle, 'Stored by this write')
    const saving = handle.save()
    await settle()
    const whileTheSaveRuns = handle.recoveryCopyMissing()
    rename(handle, 'Made while the write ran')

    gate.endOldestSave()
    await saving

    expect({
      whileTheSaveRuns,
      missing: handle.recoveryCopyMissing(),
      status: handle.saveStatus(),
    }).toEqual({ whileTheSaveRuns: false, missing: true, status: 'pending' })
  })
})

describe('what the listeners of a handle hear of a missing recovery copy', () => {
  it('hear of the change once, and of nothing new at the next write with the same outcome', async () => {
    const { ports, handle } = await openStored()
    failSnapshotWrites(ports)
    const heard = heardFrom(handle)

    await renameAndSave(handle, 'The first edit')
    await renameAndSave(handle, 'The second edit')

    expect(changesOfTheAnswer(heard)).toEqual([true])
    expect(callsWithNothingNew(heard)).toEqual([])
  })

  it('hear that it is there again as soon as a snapshot is written, whatever the save does', async () => {
    const { ports, handle } = await openStored()
    const failing = failSnapshotWrites(ports)
    await renameAndSave(handle, 'Saved without a recovery copy')
    failing.stop()
    const gate = gateSaves(ports.workspace)
    const heard = heardFrom(handle)
    rename(handle, 'Written to a snapshot')
    const saving = handle.save()
    await settle()
    const whileTheSaveRuns = {
      started: gate.started(),
      missing: handle.recoveryCopyMissing(),
      lastHeard: heard.at(-1)?.missing,
    }

    gate.endOldestSave(new Error('disk full'))
    await saving

    expect(whileTheSaveRuns).toEqual({ started: 1, missing: false, lastHeard: false })
    expect({ status: handle.saveStatus(), missing: handle.recoveryCopyMissing() }).toEqual({
      status: 'error',
      missing: false,
    })
  })

  it('log a listener that throws, and the write still counts as saved', async () => {
    const { ports, handle } = await openStored()
    const failure = new Error('the listener failed')
    failSnapshotWrites(ports)
    handle.subscribe(() => {
      if (handle.recoveryCopyMissing()) throw failure
    })

    const saved = await renameAndSave(handle, 'Saved without a recovery copy')

    expect({ saved, status: handle.saveStatus() }).toEqual({
      saved: { ok: true },
      status: 'saved',
    })
    expect(consoleError.mock.calls.flat()).toContain(failure)
  })
})

describe('a missing recovery copy when a save fails', () => {
  it('stays false when the snapshot and the save both fail', async () => {
    const { ports, handle } = await openStored()
    failSnapshotWrites(ports)
    failSaves(ports.workspace)

    const saved = await renameAndSave(handle, 'Stored nowhere')

    expect({ saved: saved.ok, missing: handle.recoveryCopyMissing() }).toEqual({
      saved: false,
      missing: false,
    })
  })

  it('stays true when a later snapshot and its save both fail', async () => {
    const { ports, handle } = await openStored()
    failSnapshotWrites(ports)
    await renameAndSave(handle, 'Saved without a recovery copy')
    failSaves(ports.workspace)

    const saved = await renameAndSave(handle, 'Stored nowhere')

    expect({ saved: saved.ok, missing: handle.recoveryCopyMissing() }).toEqual({
      saved: false,
      missing: true,
    })
  })
})

/** A handle whose open set a crash copy aside, and whose last save has no recovery copy. */
async function openAfterACrashWithoutRecoveryCopy() {
  const ports = await storedPorts()
  await writeReadableCopy(ports)
  const handle = await openProject(ports)
  const failing = failSnapshotWrites(ports)
  await renameAndSave(handle, 'Saved without a recovery copy')
  expect(handle.recoveryCopyMissing()).toBe(true)
  return { ports, handle, failing }
}

describe('the recovery copy of the handle of a restore', () => {
  it('is not missing before a save of its own worked, whatever the old handle had', async () => {
    const { ports, handle } = await openAfterACrashWithoutRecoveryCopy()
    failSaves(ports.workspace)

    const restored = handleOf(await restoreSnapshot(handle))

    expect(restored.recoveryCopyMissing()).toBe(false)
  })

  it('follows the writes of the new handle', async () => {
    const { ports, handle, failing } = await openAfterACrashWithoutRecoveryCopy()
    failing.stop()

    const restored = handleOf(await restoreSnapshot(handle))
    const afterTheRestore = restored.recoveryCopyMissing()
    failSnapshotWrites(ports)
    await renameAndSave(restored, 'Edited after the restore')

    expect({ afterTheRestore, afterTheEdit: restored.recoveryCopyMissing() }).toEqual({
      afterTheRestore: false,
      afterTheEdit: true,
    })
  })
})

describe('recoveryCopyMissing', () => {
  it('is never true for a handle that leaves its snapshots', async () => {
    const ports = await storedPorts()
    const handle = await openLeavingSnapshots(ports)
    failSnapshotWrites(ports)

    const saved = await renameAndSave(handle, 'Saved by a handle that no editor shows')

    expect({ saved, missing: handle.recoveryCopyMissing() }).toEqual({
      saved: { ok: true },
      missing: false,
    })
  })

  it('answers when it is taken off the handle', async () => {
    const { ports, handle } = await openStored()
    const { recoveryCopyMissing } = handle
    failSnapshotWrites(ports)

    await renameAndSave(handle, 'Saved without a recovery copy')

    expect(recoveryCopyMissing()).toBe(true)
  })
})
