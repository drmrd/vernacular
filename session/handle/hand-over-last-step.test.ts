import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { soundProject } from '../../tests/storage/conformance/conformance-documents'
import { PROJECT_ID, openStored } from '../flows/restore-snapshot-test-kit'
import { internalsOf } from './handle-internals'
import { rename, storedName } from './handle-test-kit'
import type { TestPorts } from './handle-test-kit'
import type { DocumentHandle } from './handle-types'
import { renameAndSave } from './recovery-copy-test-kit'

const EDIT = 'Edited before the hand-over'
const STEP_EDIT = 'Edited by the last step'
const STEP_FAILURE = 'the last step failed'

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

/**
 * A last step that notes the stored name at each call and then runs `during` with the count of
 * calls so far.
 */
function lastStep(ports: TestPorts, during: (call: number) => unknown = () => undefined) {
  const storedAtEachCall: string[] = []
  const step = async () => {
    storedAtEachCall.push(await storedName(ports.workspace, PROJECT_ID))
    await during(storedAtEachCall.length)
  }
  return { step, storedAtEachCall }
}

describe('the last step of a hand-over', () => {
  it('runs once, after the unsaved edit is stored, and then the handle ends', async () => {
    const { ports, handle } = await openStored()
    rename(handle, EDIT)
    const { step, storedAtEachCall } = lastStep(ports)

    const handedOver = await internalsOf(handle).handOver(step)

    expect(storedAtEachCall).toEqual([EDIT])
    expect(handedOver).toMatchObject({ ok: true })
    expect(await handle.save()).toMatchObject({ ok: false })
  })

  it('leaves the handle open, with its lock, when it rejects', async () => {
    const { ports, handle } = await openStored()
    const status = handle.saveStatus()

    const handedOver = await internalsOf(handle).handOver(() =>
      Promise.reject(new Error(STEP_FAILURE)),
    )

    expect(handedOver).toEqual({ ok: false, message: STEP_FAILURE })
    expect(await ports.locks.heldIds()).toEqual(new Set([PROJECT_ID]))
    expect(handle.saveStatus()).toBe(status)
    expect(await renameAndSave(handle, EDIT)).toEqual({ ok: true })
    expect(await handle.close()).toEqual({ ok: true })
  })

  it.each([
    ['not stored yet', (handle: DocumentHandle) => rename(handle, STEP_EDIT)],
    ['stored before the step ends', (handle: DocumentHandle) => renameAndSave(handle, STEP_EDIT)],
  ])('runs again, after the write, for an edit made during it and %s', async (_case, edit) => {
    const { ports, handle } = await openStored()
    const { step, storedAtEachCall } = lastStep(ports, (call) =>
      call === 1 ? edit(handle) : undefined,
    )

    const handedOver = await internalsOf(handle).handOver(step)

    expect(storedAtEachCall).toEqual([soundProject().meta.name, STEP_EDIT])
    expect(handedOver).toMatchObject({ ok: true })
  })

  it('is not needed: a hand-over without one writes the edit, ends, and keeps the lock', async () => {
    const { ports, handle } = await openStored()
    rename(handle, EDIT)

    const handedOver = await internalsOf(handle).handOver()

    expect(handedOver).toMatchObject({ ok: true })
    expect(await storedName(ports.workspace, PROJECT_ID)).toBe(EDIT)
    expect(await handle.save()).toMatchObject({ ok: false })
    expect(await ports.locks.heldIds()).toEqual(new Set([PROJECT_ID]))
  })
})
