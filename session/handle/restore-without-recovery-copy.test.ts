import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { currentBytes } from '../../tests/storage/conformance/conformance-documents'
import { restoreSnapshot } from '../flows/restore-snapshot'
import { failSnapshotWrites } from './failed-snapshot-test-kit'
import {
  AUTOSAVE_PATH,
  NEWEST_COPY_NAME,
  PROJECT_ID,
  READABLE_NAME,
  RECOVERED_PREFIX,
  ROLLING_PREFIX,
  autosaveNames,
  onlyRollingCopy,
  openProject,
  writeReadableCopy,
} from './handle-refused-snapshots-test-kit'
import { createTestPorts, failSaves, handleOf, placeDocument, storedName } from './handle-test-kit'

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})
afterEach(() => {
  vi.restoreAllMocks()
})

/**
 * Durable ports after a crash, and a handle whose open set the crash copy aside. `crash` is the
 * rolling snapshot that the copy was made from.
 */
async function openAfterACrash() {
  const ports = createTestPorts({ durable: true })
  await placeDocument(ports, PROJECT_ID, currentBytes())
  await writeReadableCopy(ports)
  const crash = await onlyRollingCopy(ports)
  const handle = await openProject(ports)
  return { ports, crash, handle }
}

describe('a restore while recovery snapshots cannot be written', () => {
  it('stores the recovered project and leaves nothing to recover', async () => {
    const { ports, handle } = await openAfterACrash()
    failSnapshotWrites(ports)

    handleOf(await restoreSnapshot(handle))

    expect(await storedName(ports.workspace, PROJECT_ID)).toBe(READABLE_NAME)
    expect(await autosaveNames(ports, RECOVERED_PREFIX)).toEqual([])
    expect(await autosaveNames(ports, ROLLING_PREFIX)).toEqual([])
    const reload = createTestPorts({ root: ports.root })
    expect(await reload.workspace.snapshots(PROJECT_ID).isRecoverable()).toBe(false)
  })

  it('keeps a snapshot that is newer than the copy it answered', async () => {
    const { ports, crash, handle } = await openAfterACrash()
    if (crash.bytes === undefined) throw new Error('Expected the bytes of the crash copy')
    await ports.root.writeFile(`${AUTOSAVE_PATH}/${NEWEST_COPY_NAME}`, crash.bytes)
    failSnapshotWrites(ports)

    handleOf(await restoreSnapshot(handle))

    expect(await autosaveNames(ports, RECOVERED_PREFIX)).toEqual([])
    expect(await autosaveNames(ports, ROLLING_PREFIX)).toEqual([NEWEST_COPY_NAME])
  })

  it('keeps both copies of the crash when its save fails too', async () => {
    const { ports, crash, handle } = await openAfterACrash()
    failSnapshotWrites(ports)
    failSaves(ports.workspace)

    handleOf(await restoreSnapshot(handle))

    expect(await autosaveNames(ports, RECOVERED_PREFIX)).toEqual([crash.recoveredName])
    expect(await autosaveNames(ports, ROLLING_PREFIX)).toEqual([crash.name])
  })
})
