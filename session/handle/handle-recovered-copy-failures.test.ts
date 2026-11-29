import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { currentBytes } from '../../tests/storage/conformance/conformance-documents'
import { restoreSnapshot } from '../flows/restore-snapshot'
import { createTestPorts, handleOf, placeDocument } from './handle-test-kit'
import type { TestPorts } from './handle-test-kit'
import {
  PROJECT_ID,
  READABLE_NAME,
  autosaveFolderOf,
  namesIn,
  openProject,
  writeReadableCopy,
} from './handle-refused-snapshots-test-kit'

const AUTOSAVE_PATH = autosaveFolderOf(PROJECT_ID)
const ROLLING_PREFIX = 'snapshot-'
const RECOVERED_PREFIX = 'recovered-'

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})
afterEach(() => {
  vi.restoreAllMocks()
})

/** Ports with a stored project and the recovery snapshot that a crash left behind. */
async function portsAfterACrash(): Promise<TestPorts> {
  const ports = createTestPorts()
  await placeDocument(ports, PROJECT_ID, currentBytes())
  await writeReadableCopy(ports)
  return ports
}

/**
 * From now on the store of `ports` is too full to take a recovered copy: each such write rejects.
 * Every other write works. The returned function makes room again.
 */
function refuseRecoveredCopies(ports: TestPorts): () => void {
  const write = ports.root.writeFile.bind(ports.root)
  ports.root.writeFile = (path, bytes) =>
    path.startsWith(`${AUTOSAVE_PATH}/${RECOVERED_PREFIX}`)
      ? Promise.reject(new DOMException('full', 'QuotaExceededError'))
      : write(path, bytes)
  return () => {
    ports.root.writeFile = write
  }
}

async function autosaveNames(ports: TestPorts, prefix: string): Promise<string[]> {
  const names = await namesIn(ports.root, AUTOSAVE_PATH)
  return names.filter((name) => name.startsWith(prefix))
}

describe('an open that cannot set the crash copy aside', () => {
  it('an open whose set-aside fails on a full store still opens, logs one error, and keeps the crash copy through a save', async () => {
    const ports = await portsAfterACrash()
    const crashCopies = await autosaveNames(ports, ROLLING_PREFIX)
    refuseRecoveredCopies(ports)

    const handle = await openProject(ports)

    expect(console.error).toHaveBeenCalledOnce()
    expect(await handle.save()).toEqual({ ok: true })
    expect(await autosaveNames(ports, ROLLING_PREFIX)).toEqual(crashCopies)
    const restored = handleOf(await restoreSnapshot(handle))
    expect(restored.session.getProject().meta.name).toBe(READABLE_NAME)
  })

  it('a later open after a failed set-aside sets the copy aside', async () => {
    const ports = await portsAfterACrash()
    const makeRoom = refuseRecoveredCopies(ports)
    const first = await openProject(ports)
    await first.save()
    await first.close()
    makeRoom()

    await openProject(createTestPorts({ root: ports.root, index: ports.index }))

    expect(await autosaveNames(ports, RECOVERED_PREFIX)).toHaveLength(1)
  })
})
