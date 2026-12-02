import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renameProject } from '../../core'
import { currentBytes } from '../../tests/storage/conformance/conformance-documents'
import { settle } from '../autosave/save-gate-test-kit'
import type { DocumentHandle, HandleNotice } from './handle-types'
import { createTestPorts, openOrThrow, placeDocument, workspaceRequest } from './handle-test-kit'

const PROJECT_ID = 'a'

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
    const before = handle.session.getProject()

    rename(handle, 'After the close')
    rename(handle, 'After the close again')

    expect(handle.session.getProject()).toBe(before)
    expect(notices).toEqual(['edit-refused-after-close'])
  })

  it('while the close is still pending is refused as well', async () => {
    const { handle, notices } = await openStored()
    const before = handle.session.getProject()
    const closing = handle.close()

    rename(handle, 'During the close')
    await closing
    await settle()

    expect(handle.session.getProject()).toBe(before)
    expect(notices).toEqual(['edit-refused-after-close'])
  })
})
