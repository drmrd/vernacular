import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renameProject } from '../../core'
import { currentBytes } from '../../tests/storage/conformance/conformance-documents'
import type { DocumentHandle } from './handle-types'
import {
  createTestPorts,
  openOrThrow,
  placeDocument,
  storedProject,
  workspaceRequest,
} from './handle-test-kit'
import type { TestPorts } from './handle-test-kit'

const PROJECT_ID = 'a'

async function openStored(): Promise<{ ports: TestPorts; handle: DocumentHandle }> {
  const ports = createTestPorts()
  await placeDocument(ports, PROJECT_ID, currentBytes())
  const handle = await openOrThrow(ports, workspaceRequest(PROJECT_ID))
  return { ports, handle }
}

async function storedName(ports: TestPorts): Promise<string> {
  return (await storedProject(ports.workspace, PROJECT_ID)).meta.name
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

describe('closing a document handle while a transaction is open', () => {
  it('commits the transaction before the last write, so the file keeps what the steps made', async () => {
    const { ports, handle } = await openStored()
    const transaction = handle.session.beginTransaction('Rename the project')
    transaction.dispatch(renameProject('Where the drag stopped'))

    expect(await handle.close()).toEqual({ ok: true })

    expect(transaction.isOpen()).toBe(false)
    expect(await storedName(ports)).toBe('Where the drag stopped')
  })

  it('leaves the project as the steps made it, as the committed project', async () => {
    const { handle } = await openStored()
    handle.session.beginTransaction('Rename the project').dispatch(renameProject('Mid-drag'))

    await handle.close()

    expect(handle.session.getProject().meta.name).toBe('Mid-drag')
    expect(handle.session.getCommittedProject()).toBe(handle.session.getProject())
  })

  it('writes the original name when the transaction was discarded before the close', async () => {
    const { ports, handle } = await openStored()
    const original = handle.session.getProject().meta.name
    const transaction = handle.session.beginTransaction('Rename the project')
    transaction.dispatch(renameProject('Not kept'))
    transaction.discard()

    expect(await handle.close()).toEqual({ ok: true })

    expect(await storedName(ports)).toBe(original)
  })
})
