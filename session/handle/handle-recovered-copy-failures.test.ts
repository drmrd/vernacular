import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renamed } from '../../tests/storage/conformance/conformance-documents'
import { restoreSnapshot } from '../flows/restore-snapshot'
import { createTestPorts, handleOf, rename, storedProject } from './handle-test-kit'
import type { TestPorts } from './handle-test-kit'
import {
  AUTOSAVE_PATH,
  PROJECT_ID,
  READABLE_NAME,
  RECOVERED_PREFIX,
  ROLLING_PREFIX,
  autosaveNames,
  logSnapshotCalls,
  onlyRollingCopy,
  openProject,
  portsAfterACrash,
  portsWithStoredProject,
} from './handle-refused-snapshots-test-kit'

const EARLIER_CRASH_NAME = 'Earlier crash'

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

/** The bytes of a rolling snapshot of the stored project `a`, renamed to `name`. */
async function snapshotBytesNamed(name: string): Promise<Uint8Array> {
  const scratch = await portsWithStoredProject()
  const project = await storedProject(scratch.workspace, PROJECT_ID)
  await scratch.workspace.snapshots(PROJECT_ID).writeSnapshot(renamed(project, name))
  const { bytes } = await onlyRollingCopy(scratch)
  if (bytes === undefined) throw new Error('Expected the bytes of a rolling snapshot')
  return bytes
}

/**
 * Ports after a second crash: a recovered copy of an earlier crash, the rolling snapshot of the
 * last one, and a store too full to set that snapshot aside until `makeRoom` is called.
 */
async function portsAfterASecondCrash() {
  const ports = await portsAfterACrash()
  const crash = await onlyRollingCopy(ports)
  const earlier = await snapshotBytesNamed(EARLIER_CRASH_NAME)
  await ports.root.writeFile(`${AUTOSAVE_PATH}/${RECOVERED_PREFIX}1.json`, earlier)
  const makeRoom = refuseRecoveredCopies(ports)
  return { ports, crash, makeRoom }
}

/** Opens the project `a`, restores its recovered copy, edits the restored project, and saves. */
async function restoreAndSave(ports: TestPorts) {
  const restored = handleOf(await restoreSnapshot(await openProject(ports)))
  const restoredName = restored.session.getProject().meta.name
  rename(restored, 'Edited after the restore')
  return { restored, restoredName, saved: await restored.save() }
}

describe('a restore from a handle that could not set the crash copy aside', () => {
  it('a restore after a failed set-aside keeps the crash copy that was not set aside through a save', async () => {
    const { ports, crash } = await portsAfterASecondCrash()

    const { restoredName, saved } = await restoreAndSave(ports)

    expect(restoredName).toBe(EARLIER_CRASH_NAME)
    expect(saved).toEqual({ ok: true })
    expect(await autosaveNames(ports, ROLLING_PREFIX)).toEqual([crash.name])
    expect(await ports.root.readFile(`${AUTOSAVE_PATH}/${crash.name}`)).toEqual(crash.bytes)
    expect(await autosaveNames(ports, RECOVERED_PREFIX)).toEqual([])
  })

  it('the next open after such a restore sets the crash copy aside and restores it', async () => {
    const { ports, crash, makeRoom } = await portsAfterASecondCrash()
    const { restored } = await restoreAndSave(ports)
    makeRoom()
    await restored.close()

    const next = await openProject(createTestPorts({ root: ports.root, index: ports.index }))

    expect(await autosaveNames(ports, RECOVERED_PREFIX)).toEqual([crash.recoveredName])
    const again = handleOf(await restoreSnapshot(next))
    expect(again.session.getProject().meta.name).toBe(READABLE_NAME)
  })
})

describe('a discard from a handle that could not set the crash copy aside', () => {
  it('a discard after a failed set-aside removes the offered copy and keeps the crash copy', async () => {
    const { ports, crash } = await portsAfterASecondCrash()
    const handle = await openProject(ports)

    await handle.snapshots.discardRecoveredCopy()

    expect(await autosaveNames(ports, ROLLING_PREFIX)).toEqual([crash.name])
    expect(await ports.root.readFile(`${AUTOSAVE_PATH}/${crash.name}`)).toEqual(crash.bytes)
    expect(await autosaveNames(ports, RECOVERED_PREFIX)).toEqual([])
  })
})

const CLOCK_BACK_CRASH_NAME = `${ROLLING_PREFIX}200.json`

/**
 * Ports after a second crash with the clock moved back in between: the recovered copy of the
 * earlier crash has a higher timestamp than the rolling snapshot of the last one. The store is too
 * full to set that snapshot aside.
 */
async function portsAfterACrashWithTheClockMovedBack() {
  const ports = await portsWithStoredProject()
  const crashBytes = await snapshotBytesNamed(READABLE_NAME)
  await ports.root.writeFile(`${AUTOSAVE_PATH}/${CLOCK_BACK_CRASH_NAME}`, crashBytes)
  const earlier = await snapshotBytesNamed(EARLIER_CRASH_NAME)
  await ports.root.writeFile(`${AUTOSAVE_PATH}/${RECOVERED_PREFIX}300.json`, earlier)
  refuseRecoveredCopies(ports)
  return { ports, crashBytes }
}

/** The first removal of a recovered copy of `ports` rejects; every later removal works. */
function failTheFirstRecoveredCopyRemoval(ports: TestPorts): void {
  const remove = ports.root.removeFile.bind(ports.root)
  let failed = false
  ports.root.removeFile = (path) => {
    if (failed || !path.startsWith(`${AUTOSAVE_PATH}/${RECOVERED_PREFIX}`)) return remove(path)
    failed = true
    return Promise.reject(new Error('the recovered copy cannot be removed'))
  }
}

describe('a discard from a handle that left a rolling snapshot older than the offered copy', () => {
  it('a discard after a failed set-aside keeps a rolling snapshot older than the offered copy', async () => {
    const { ports, crashBytes } = await portsAfterACrashWithTheClockMovedBack()
    const handle = await openProject(ports)

    await handle.snapshots.discardRecoveredCopy()

    expect(await autosaveNames(ports, ROLLING_PREFIX)).toEqual([CLOCK_BACK_CRASH_NAME])
    expect(await ports.root.readFile(`${AUTOSAVE_PATH}/${CLOCK_BACK_CRASH_NAME}`)).toEqual(
      crashBytes,
    )
    expect(await autosaveNames(ports, RECOVERED_PREFIX)).toEqual([])
  })

  it('a second discard after a failed removal still keeps that rolling snapshot', async () => {
    const { ports, crashBytes } = await portsAfterACrashWithTheClockMovedBack()
    const handle = await openProject(ports)
    failTheFirstRecoveredCopyRemoval(ports)

    await expect(handle.snapshots.discardRecoveredCopy()).rejects.toThrow()
    await handle.snapshots.discardRecoveredCopy()

    expect(await autosaveNames(ports, ROLLING_PREFIX)).toEqual([CLOCK_BACK_CRASH_NAME])
    expect(await ports.root.readFile(`${AUTOSAVE_PATH}/${CLOCK_BACK_CRASH_NAME}`)).toEqual(
      crashBytes,
    )
    expect(await autosaveNames(ports, RECOVERED_PREFIX)).toEqual([])
  })
})

describe('a restore from a handle that left a rolling snapshot older than the offered copy', () => {
  it('a restore after a failed set-aside keeps a rolling snapshot older than the offered copy', async () => {
    const { ports, crashBytes } = await portsAfterACrashWithTheClockMovedBack()
    const handle = await openProject(ports)

    const restored = handleOf(await restoreSnapshot(handle))

    expect(restored.session.getProject().meta.name).toBe(EARLIER_CRASH_NAME)
    expect(await autosaveNames(ports, ROLLING_PREFIX)).toEqual([CLOCK_BACK_CRASH_NAME])
    expect(await ports.root.readFile(`${AUTOSAVE_PATH}/${CLOCK_BACK_CRASH_NAME}`)).toEqual(
      crashBytes,
    )
    expect(await autosaveNames(ports, RECOVERED_PREFIX)).toEqual([])
  })
})
