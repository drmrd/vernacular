import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { currentBytes } from '../../tests/storage/conformance/conformance-documents'
import { gateSaves, settle } from '../autosave/save-gate-test-kit'
import { failSnapshotWrites } from './failed-snapshot-test-kit'
import { internalsOf } from './handle-internals'
import { PROJECT_ID, openProject } from './handle-refused-snapshots-test-kit'
import { createTestPorts, placeDocument, rename } from './handle-test-kit'
import type { DocumentHandle, SaveStatus } from './handle-types'

let consoleError: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  vi.useFakeTimers()
  consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

/** Durable ports with the stored project `a`, and a handle on it. */
async function openStored() {
  const ports = createTestPorts({ durable: true })
  await placeDocument(ports, PROJECT_ID, currentBytes())
  const handle = await openProject(ports)
  return { ports, handle }
}

/** What the handle answered at each call of a listener, from now on. */
function heardFrom(handle: DocumentHandle) {
  const heard: { status: SaveStatus; missing: boolean }[] = []
  handle.subscribe(() =>
    heard.push({ status: handle.saveStatus(), missing: handle.recoveryCopyMissing() }),
  )
  return heard
}

/** What a listener hears of an edit and its save when the recovery copy is never missing. */
const PENDING_THEN_SAVED = [
  { status: 'pending', missing: false },
  { status: 'saved', missing: false },
]

describe('what the listeners of a handle hear of an edit and its save', () => {
  it('is each new save status, also when the answer about the recovery copy stays', async () => {
    const { handle } = await openStored()
    const heard = heardFrom(handle)

    rename(handle, 'Written with its recovery copy')
    await handle.save()

    expect(heard).toEqual(PENDING_THEN_SAVED)
  })

  it('is nothing of a failed snapshot when the handle leaves its snapshots during the write', async () => {
    const { ports, handle } = await openStored()
    const failing = failSnapshotWrites(ports)
    const gate = gateSaves(ports.workspace)
    const heard = heardFrom(handle)
    rename(handle, 'Stored after the handle left its snapshots')
    const saving = handle.save()
    await settle()
    expect(gate.started()).toBe(1)
    expect(consoleError.mock.calls.flat()).toContain(failing.error)

    internalsOf(handle).leaveSnapshots()
    gate.endOldestSave()

    expect(await saving).toEqual({ ok: true })
    expect(handle.recoveryCopyMissing()).toBe(false)
    expect(heard).toEqual(PENDING_THEN_SAVED)
  })
})
