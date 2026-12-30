import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CURRENT_SCHEMA_VERSION } from '../../core'
import { versionFixtureBytes } from '../../tests/fixtures/projects/versions'
import { DEFAULT_AUTOSAVE_DELAY_MS } from '../autosave/create-autosave'
import { gateSaves, settle } from '../autosave/save-gate-test-kit'
import type { SaveGate } from '../autosave/save-gate-test-kit'
import { restoreSnapshot } from '../flows/restore-snapshot'
import {
  createTestPorts,
  failureOf,
  handleOf,
  rename,
  storedName,
  workspaceRequest,
} from './handle-test-kit'
import type { DocumentHandle } from './handle-types'
import {
  AUTOSAVE_PATH,
  PROJECT_ID,
  READABLE_NAME,
  RECOVERED_PREFIX,
  autosaveNames,
  logSnapshotCalls,
  namesIn,
  onlyRollingCopy,
  openLeavingSnapshots,
  openProject,
  portsAfterACrash,
  portsWithStoredProject,
  rejectSetAside,
} from './handle-refused-snapshots-test-kit'

const OLDEST_FIXTURE_VERSION = 8
const EARLIER_BUILD_COPY_NAME = 'snapshot-7.json'
const EDITED_NAME = 'Edited before the answer'

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

async function restoredName(handle: DocumentHandle): Promise<string> {
  return handleOf(await restoreSnapshot(handle)).session.getProject().meta.name
}

/** Ends each held save, also one that starts later, until `work` has settled. */
async function endSavesUntilSettled(gate: SaveGate, work: Promise<unknown>): Promise<void> {
  const settled = work.then(
    () => 'settled' as const,
    () => 'settled' as const,
  )
  const nextSaveHeld = () => gate.untilSaveHeld().then(() => 'held' as const)
  while ((await Promise.race([settled, nextSaveHeld()])) === 'held') {
    gate.endOldestSave()
  }
}

describe('an open of a project with a crash copy', () => {
  it('an open sets the crash copy aside before the first save', async () => {
    const ports = await portsAfterACrash()
    const crash = await onlyRollingCopy(ports)

    await openProject(ports)

    expect(await autosaveNames(ports, RECOVERED_PREFIX)).toEqual([crash.recoveredName])
    expect(await ports.root.readFile(`${AUTOSAVE_PATH}/${crash.recoveredName}`)).toEqual(
      crash.bytes,
    )
  })

  it('an open after an earlier build left a crash copy sets it aside unchanged and restores it migrated', async () => {
    const ports = await portsWithStoredProject()
    const earlier = versionFixtureBytes(OLDEST_FIXTURE_VERSION)
    await ports.root.writeFile(`${AUTOSAVE_PATH}/${EARLIER_BUILD_COPY_NAME}`, earlier)

    const handle = await openProject(ports)
    const setAside = await ports.root.readFile(`${AUTOSAVE_PATH}/recovered-7.json`)
    const restored = handleOf(await restoreSnapshot(handle))

    expect(setAside).toEqual(earlier)
    expect(restored.session.getProject().meta.schemaVersion).toBe(CURRENT_SCHEMA_VERSION)
  })
})

describe('a write before the recovery prompt is answered', () => {
  it('a save with no edit before the answer leaves the crash copy for restore', async () => {
    const handle = await openProject(await portsAfterACrash())

    expect(await handle.save()).toEqual({ ok: true })

    expect(await restoredName(handle)).toBe(READABLE_NAME)
  })

  it('a save after the crash copy is set aside writes and prunes the snapshots as usual', async () => {
    const ports = await portsAfterACrash()
    const snapshotCalls = logSnapshotCalls(ports.workspace)
    const handle = await openProject(ports)

    await handle.save()

    expect(snapshotCalls).toEqual([`writeSnapshot:${PROJECT_ID}`, `prune:${PROJECT_ID}`])
  })

  it('an edit and its autosave before the answer leave the crash copy for restore', async () => {
    const ports = await portsAfterACrash()
    const handle = await openProject(ports)

    rename(handle, EDITED_NAME)
    await vi.advanceTimersByTimeAsync(DEFAULT_AUTOSAVE_DELAY_MS)
    await settle()

    expect(await storedName(ports.workspace, PROJECT_ID)).toBe(EDITED_NAME)
    expect(await restoredName(handle)).toBe(READABLE_NAME)
  })

  it('a restore while a save runs still restores the crash copy', async () => {
    const ports = await portsAfterACrash()
    const handle = await openProject(ports)
    const gate = gateSaves(ports.workspace)
    const saving = handle.save()
    await settle()
    const startedBeforeTheRestore = gate.started()

    const restoring = restoredName(handle)
    await endSavesUntilSettled(gate, restoring)

    expect(startedBeforeTheRestore).toBe(1)
    expect(await restoring).toBe(READABLE_NAME)
    expect(await saving).toEqual({ ok: true })
  })
})

describe('a crash copy that waits for its answer', () => {
  it('a reopen before the answer offers the same copy and sets nothing new aside', async () => {
    const ports = await portsAfterACrash()
    const crash = await onlyRollingCopy(ports)
    const first = await openProject(ports)
    await first.save()
    await first.close()
    const reloaded = createTestPorts({ root: ports.root, index: ports.index })

    const second = await openProject(reloaded)

    expect(await second.snapshots.isRecoverable()).toBe(true)
    expect(await autosaveNames(reloaded, RECOVERED_PREFIX)).toEqual([crash.recoveredName])
  })

  it('a second tab that finds the project open elsewhere leaves the autosave folder as it was', async () => {
    const ports = await portsAfterACrash()
    await openProject(ports)
    const before = await namesIn(ports.root, AUTOSAVE_PATH)
    const secondTab = createTestPorts({ root: ports.root, lockRegistry: ports.lockRegistry })

    const failure = await failureOf(secondTab, workspaceRequest(PROJECT_ID))

    expect(failure).toMatchObject({ kind: 'open-elsewhere' })
    expect(await namesIn(ports.root, AUTOSAVE_PATH)).toEqual(before)
  })

  it('without the lock API a second tab sees the same recovered copy, and a discard in one leaves nothing to restore in the other', async () => {
    const ports = await portsAfterACrash()
    const crash = await onlyRollingCopy(ports)
    const tabA = await openProject(ports)
    const tabB = await openProject(createTestPorts({ root: ports.root }))
    const sharedCopies = await autosaveNames(ports, RECOVERED_PREFIX)

    await tabA.snapshots.removeRecoveredCopy()
    await tabA.snapshots.prune()
    const restoreInTabB = await restoreSnapshot(tabB)

    expect(sharedCopies).toEqual([crash.recoveredName])
    expect(restoreInTabB).toEqual({ ok: false, failure: { kind: 'nothing-to-restore' } })
  })
})

describe('an open that sets no crash copy aside', () => {
  it('an open with no recovery snapshot sets nothing aside', async () => {
    const ports = await portsWithStoredProject()

    await openProject(ports)

    expect(await autosaveNames(ports, RECOVERED_PREFIX)).toEqual([])
  })

  it('an open that leaves its snapshots sets nothing aside', async () => {
    const ports = await portsAfterACrash()

    await openLeavingSnapshots(ports)

    expect(await autosaveNames(ports, RECOVERED_PREFIX)).toEqual([])
  })

  it('an open whose refused move rejects sets nothing aside', async () => {
    const ports = await portsAfterACrash()
    rejectSetAside(ports.workspace, new Error('the disk is full'))

    await openProject(ports)

    expect(await autosaveNames(ports, RECOVERED_PREFIX)).toEqual([])
  })
})
