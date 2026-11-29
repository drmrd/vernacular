import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { currentBytes, renamed } from '../../tests/storage/conformance/conformance-documents'
import { autosaveFolderOf } from '../handle/handle-refused-snapshots-test-kit'
import {
  DOCUMENT_FILE,
  createTestPorts,
  handleOf,
  openOrThrow,
  placeDocument,
  storedName,
  storedProject,
  workspaceRequest,
} from '../handle/handle-test-kit'
import type { TestPorts } from '../handle/handle-test-kit'
import { restoreSnapshot } from './restore-snapshot'
import { PROJECT_ID, RECOVERED_NAME } from './restore-snapshot-test-kit'

const AUTOSAVE_PATH = autosaveFolderOf(PROJECT_ID)
const RECOVERED_FILE = 'recovered-1.json'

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

/**
 * Ports with a stored project whose only recovery file is a recovered copy under the recovered
 * name: what the autosave folder holds when a save succeeded before the prompt was answered.
 */
async function portsWithOnlyARecoveredCopy(): Promise<TestPorts> {
  const ports = createTestPorts()
  await placeDocument(ports, PROJECT_ID, currentBytes())
  const snapshots = ports.workspace.snapshots(PROJECT_ID)
  const stored = await storedProject(ports.workspace, PROJECT_ID)
  await snapshots.writeSnapshot(renamed(stored, RECOVERED_NAME))
  const [written] = await ports.root.list(AUTOSAVE_PATH)
  const bytes = await ports.root.readFile(`${AUTOSAVE_PATH}/${written}`)
  if (bytes === undefined) throw new Error('Expected the snapshot that was just written')
  await ports.root.writeFile(`${AUTOSAVE_PATH}/${RECOVERED_FILE}`, bytes)
  await snapshots.prune()
  return ports
}

/** From now on each write of the stored document rejects; every other file is written. */
function failDocumentWrites(ports: TestPorts): void {
  const realWrite = ports.root.writeFile.bind(ports.root)
  ports.root.writeFile = (path, bytes) =>
    path === `${PROJECT_ID}/${DOCUMENT_FILE}`
      ? Promise.reject(new Error('the disk is full'))
      : realWrite(path, bytes)
}

/** From now on the snapshots of the store cannot remove the recovered copy. Call before the open. */
function rejectRecoveredCopyRemoval(ports: TestPorts): void {
  const realSnapshots = ports.workspace.snapshots.bind(ports.workspace)
  ports.workspace.snapshots = (id) =>
    Object.assign(realSnapshots(id), {
      removeRecoveredCopy: () => Promise.reject(new Error('the file cannot be removed')),
    })
}

describe('a restore of the recovered copy', () => {
  it('a restore that stores the restored document removes the recovered copy', async () => {
    const ports = await portsWithOnlyARecoveredCopy()
    const current = await openOrThrow(ports, workspaceRequest(PROJECT_ID))

    const restored = handleOf(await restoreSnapshot(current))

    expect(restored.session.getProject().meta.name).toBe(RECOVERED_NAME)
    expect(await ports.root.list(AUTOSAVE_PATH)).not.toContain(RECOVERED_FILE)
    expect(await restored.snapshots.isRecoverable()).toBe(false)
  })

  it('a restore whose save fails keeps the recovered copy', async () => {
    const ports = await portsWithOnlyARecoveredCopy()
    const current = await openOrThrow(ports, workspaceRequest(PROJECT_ID))
    failDocumentWrites(ports)

    const restored = handleOf(await restoreSnapshot(current))

    expect(restored.session.getProject().meta.name).toBe(RECOVERED_NAME)
    expect(await storedName(ports.workspace, PROJECT_ID)).not.toBe(RECOVERED_NAME)
    expect(await ports.root.list(AUTOSAVE_PATH)).toContain(RECOVERED_FILE)
  })

  it('a restore whose removal rejects still gives the restored handle and logs one error', async () => {
    const ports = await portsWithOnlyARecoveredCopy()
    rejectRecoveredCopyRemoval(ports)
    const current = await openOrThrow(ports, workspaceRequest(PROJECT_ID))
    consoleError.mockClear()

    const restored = handleOf(await restoreSnapshot(current))

    expect(restored.session.getProject().meta.name).toBe(RECOVERED_NAME)
    expect(consoleError).toHaveBeenCalledTimes(1)
    expect(await restored.snapshots.isRecoverable()).toBe(true)
  })
})
