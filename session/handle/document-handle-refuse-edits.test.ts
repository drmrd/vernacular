import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renameProject } from '../../core'
import { currentBytes } from '../../tests/storage/conformance/conformance-documents'
import { settle } from '../autosave/save-gate-test-kit'
import type { DocumentHandle, HandleNotice } from './handle-types'
import {
  createControlledLocks,
  createTestPorts,
  follow,
  openOrThrow,
  placeDocument,
  workspaceRequest,
} from './handle-test-kit'

const PROJECT_ID = 'a'

/** What a session returns for an edit that its closed handle refuses. */
const CLOSED_REFUSAL = {
  status: 'rejected',
  rejection: { rule: 'session/closed', message: expect.stringMatching(/\S/), detail: null },
}

async function openStored(): Promise<{ handle: DocumentHandle; notices: HandleNotice[] }> {
  const ports = createTestPorts()
  await placeDocument(ports, PROJECT_ID, currentBytes())
  const handle = await openOrThrow(ports, workspaceRequest(PROJECT_ID))
  const notices: HandleNotice[] = []
  handle.onNotice((notice) => notices.push(notice))
  return { handle, notices }
}

function rename(handle: DocumentHandle, name: string): void {
  handle.session.dispatch(renameProject(name))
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

describe('an edit sent to a document handle', () => {
  it('before the close applies and raises no refusal notice', async () => {
    const { handle, notices } = await openStored()

    rename(handle, 'Before the close')

    expect(handle.session.getProject().meta.name).toBe('Before the close')
    expect(notices).toEqual([])
  })

  it('after the close resolved leaves the project unchanged and raises one refusal notice', async () => {
    const { handle, notices } = await openStored()
    expect(await handle.close()).toEqual({ ok: true })
    const nameBefore = handle.session.getProject().meta.name

    rename(handle, 'After the close')
    rename(handle, 'After the close again')

    expect(handle.session.getProject().meta.name).toBe(nameBefore)
    expect(notices).toEqual(['edit-refused-after-close'])
  })

  it('after the close resolved returns the rejection session/closed and tells no subscriber of the session', async () => {
    const { handle } = await openStored()
    expect(await handle.close()).toEqual({ ok: true })
    const changes: unknown[] = []
    handle.session.subscribe((change) => changes.push(change))

    const outcome = handle.session.dispatch(renameProject('After the close'))

    expect(outcome).toEqual(CLOSED_REFUSAL)
    expect(changes).toEqual([])
  })

  it('after the last flush while the lock is not yet released is refused', async () => {
    const locks = createControlledLocks()
    const ports = createTestPorts()
    await placeDocument(ports, PROJECT_ID, currentBytes())
    const handle = await openOrThrow({ ...ports, locks: locks.port }, workspaceRequest(PROJECT_ID))
    const notices: HandleNotice[] = []
    handle.onNotice((notice) => notices.push(notice))
    const nameBefore = handle.session.getProject().meta.name
    const closing = follow(handle.close())
    await settle()
    expect(closing()).toEqual({ status: 'pending' })

    rename(handle, 'During the release')

    expect(handle.session.getProject().meta.name).toBe(nameBefore)
    expect(notices).toEqual(['edit-refused-after-close'])
    locks.endRelease()
    await settle()
    expect(closing()).toEqual({ status: 'resolved', outcome: { ok: true } })
  })
})

describe('an undo or redo sent to a document handle', () => {
  it('before the close undoes the rename and raises no refusal notice', async () => {
    const { handle, notices } = await openStored()
    const original = handle.session.getProject().meta.name
    rename(handle, 'Renamed')

    expect(handle.session.undo().status).toBe('applied')

    expect(handle.session.getProject().meta.name).toBe(original)
    expect(notices).toEqual([])
  })

  it('before the close redoes an undone rename and raises no refusal notice', async () => {
    const { handle, notices } = await openStored()
    rename(handle, 'Renamed')
    expect(handle.session.undo().status).toBe('applied')

    expect(handle.session.redo().status).toBe('applied')

    expect(handle.session.getProject().meta.name).toBe('Renamed')
    expect(notices).toEqual([])
  })

  it('after the close resolved refuses the undo and raises one refusal notice', async () => {
    const { handle, notices } = await openStored()
    rename(handle, 'Renamed')
    expect(await handle.close()).toEqual({ ok: true })
    const nameBefore = handle.session.getProject().meta.name

    expect(handle.session.undo()).toEqual(CLOSED_REFUSAL)

    expect(handle.session.getProject().meta.name).toBe(nameBefore)
    expect(notices).toEqual(['edit-refused-after-close'])
  })

  it('after the close resolved refuses the redo and raises one refusal notice', async () => {
    const { handle, notices } = await openStored()
    rename(handle, 'Renamed')
    expect(handle.session.undo().status).toBe('applied')
    expect(await handle.close()).toEqual({ ok: true })
    const nameBefore = handle.session.getProject().meta.name

    expect(handle.session.redo()).toEqual(CLOSED_REFUSAL)
    expect(handle.session.undo()).toEqual(CLOSED_REFUSAL)

    expect(handle.session.getProject().meta.name).toBe(nameBefore)
    expect(notices).toEqual(['edit-refused-after-close'])
  })
})

describe('a group of commands or a transaction sent to a document handle after the close', () => {
  it('refuses transact with session/closed, leaves the project, and raises one refusal notice', async () => {
    const { handle, notices } = await openStored()
    expect(await handle.close()).toEqual({ ok: true })
    const nameBefore = handle.session.getProject().meta.name

    const outcome = handle.session.transact('Rename', [renameProject('After the close')])

    expect(outcome).toEqual(CLOSED_REFUSAL)
    expect(handle.session.getProject().meta.name).toBe(nameBefore)
    expect(notices).toEqual(['edit-refused-after-close'])
  })

  it('refuses beginTransaction with a handle that is not open and refuses every step with session/closed', async () => {
    const { handle, notices } = await openStored()
    expect(await handle.close()).toEqual({ ok: true })
    const nameBefore = handle.session.getProject().meta.name

    const transaction = handle.session.beginTransaction('Rename')

    expect(transaction.isOpen()).toBe(false)
    expect(transaction.dispatch(renameProject('After the close'))).toEqual(CLOSED_REFUSAL)
    expect(transaction.replace([renameProject('After the close')])).toEqual(CLOSED_REFUSAL)
    expect(handle.session.getProject().meta.name).toBe(nameBefore)
    expect(notices).toEqual(['edit-refused-after-close'])
  })

  it('leaves the transaction of a closed handle not open and raises no notice when it is discarded', async () => {
    const { handle, notices } = await openStored()
    expect(await handle.close()).toEqual({ ok: true })
    const nameBefore = handle.session.getProject().meta.name
    const transaction = handle.session.beginTransaction('Rename')
    const openBeforeDiscard = transaction.isOpen()

    transaction.discard()

    expect([openBeforeDiscard, transaction.isOpen()]).toEqual([false, false])
    expect(handle.session.getProject().meta.name).toBe(nameBefore)
    expect(notices).toEqual([])
  })
})
