// @vitest-environment node
// Reads .building archives; node aligns Uint8Array realms with fflate.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renameProject } from '../../core'
import type { Project } from '../../core'
import { ZipBundleProjectStore, bundleFilename } from '../../storage'
import { currentBytes } from '../../tests/storage/conformance/conformance-documents'
import {
  createTestPorts,
  openOrThrow,
  placeDocument,
  storedName,
  storedProject,
  workspaceRequest,
} from '../handle/handle-test-kit'
import type { DocumentHandle } from '../handle/handle-types'
import type { TestPorts } from '../handle/handle-test-kit'
import { exportArchive } from './export-archive'

const PROJECT_ID = 'a'
const STEP_NAME = 'Named by a step that is not committed'

async function openStored(): Promise<{ ports: TestPorts; handle: DocumentHandle }> {
  const ports = createTestPorts()
  await placeDocument(ports, PROJECT_ID, currentBytes())
  return { ports, handle: await openOrThrow(ports, workspaceRequest(PROJECT_ID)) }
}

async function documentIn(archive: Uint8Array): Promise<Project> {
  const store = await ZipBundleProjectStore.fromBundle(PROJECT_ID, archive)
  return storedProject(store, PROJECT_ID)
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

describe('an export of the open project while a transaction of its session is open', () => {
  it('packs the committed document without the steps and names the file after the committed name', async () => {
    const { ports, handle } = await openStored()
    const committedName = await storedName(ports.workspace, PROJECT_ID)
    handle.session.beginTransaction('Rename').dispatch(renameProject(STEP_NAME))

    const result = await exportArchive(handle)

    if (!result.ok) throw new Error(`Expected the export to succeed: ${result.message}`)
    expect((await documentIn(result.bytes)).meta.name).toBe(committedName)
    expect(result.fileName).toBe(bundleFilename(committedName))
  })

  it('packs a change that was committed before the transaction began', async () => {
    const { handle } = await openStored()
    handle.session.dispatch(renameProject('Committed name'))
    handle.session.beginTransaction('Rename').dispatch(renameProject(STEP_NAME))

    const result = await exportArchive(handle)

    if (!result.ok) throw new Error(`Expected the export to succeed: ${result.message}`)
    expect((await documentIn(result.bytes)).meta.name).toBe('Committed name')
  })

  it('leaves the transaction open, so a later commit keeps the steps', async () => {
    const { handle } = await openStored()
    const transaction = handle.session.beginTransaction('Rename')
    transaction.dispatch(renameProject(STEP_NAME))

    await exportArchive(handle)

    expect(transaction.isOpen()).toBe(true)
    expect(handle.session.getProject().meta.name).toBe(STEP_NAME)
  })
})
