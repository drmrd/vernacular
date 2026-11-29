import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { restoreSnapshot } from '../flows/restore-snapshot'
import { createTestPorts, handleOf, rename } from './handle-test-kit'
import type { TestPorts } from './handle-test-kit'
import {
  AUTOSAVE_PATH,
  READABLE_NAME,
  RECOVERED_PREFIX,
  ROLLING_PREFIX,
  autosaveNames,
  logSnapshotCalls,
  onlyRollingCopy,
  openProject,
  portsAfterACrash,
} from './handle-refused-snapshots-test-kit'

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})
afterEach(() => {
  vi.restoreAllMocks()
})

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

describe('an open that cannot set the crash copy aside', () => {
  it('an open whose set-aside fails on a full store still opens, logs one error, and keeps the crash copy through a save', async () => {
    const ports = await portsAfterACrash()
    const crash = await onlyRollingCopy(ports)
    refuseRecoveredCopies(ports)

    const handle = await openProject(ports)

    expect(console.error).toHaveBeenCalledOnce()
    expect(await handle.save()).toEqual({ ok: true })
    expect(await autosaveNames(ports, ROLLING_PREFIX)).toEqual([crash.name])
    expect(await ports.root.readFile(`${AUTOSAVE_PATH}/${crash.name}`)).toEqual(crash.bytes)
    const restored = handleOf(await restoreSnapshot(handle))
    expect(restored.session.getProject().meta.name).toBe(READABLE_NAME)
  })

  it('no save after a failed set-aside writes or prunes a snapshot, even once there is room again', async () => {
    const ports = await portsAfterACrash()
    const makeRoom = refuseRecoveredCopies(ports)
    const snapshotCalls = logSnapshotCalls(ports.workspace)
    const handle = await openProject(ports)

    const whileFull = await handle.save()
    makeRoom()
    rename(handle, 'Edited once there is room')
    const withRoom = await handle.save()

    expect([whileFull, withRoom]).toEqual([{ ok: true }, { ok: true }])
    expect(snapshotCalls).toEqual([])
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
