import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CURRENT_SCHEMA_VERSION } from '../../core'
import { currentBytes } from '../../tests/storage/conformance/conformance-documents'
import { versionFixtureBytes } from '../../tests/fixtures/projects/versions'
import { DEFAULT_AUTOSAVE_DELAY_MS } from '../autosave/create-autosave'
import { gateSaves, settle } from '../autosave/save-gate-test-kit'
import type { SaveGate } from '../autosave/save-gate-test-kit'
import { restoreSnapshot } from '../flows/restore-snapshot'
import {
  createTestPorts,
  failureOf,
  handleOf,
  placeDocument,
  rename,
  settlementOf,
  storedName,
  workspaceRequest,
} from './handle-test-kit'
import type { TestPorts } from './handle-test-kit'
import type { DocumentHandle } from './handle-types'
import {
  PROJECT_ID,
  READABLE_NAME,
  autosaveFolderOf,
  namesIn,
  openLeavingSnapshots,
  openProject,
  rejectSetAside,
  writeReadableCopy,
} from './handle-refused-snapshots-test-kit'

const AUTOSAVE_PATH = autosaveFolderOf(PROJECT_ID)
const ROLLING_PREFIX = 'snapshot-'
const RECOVERED_PREFIX = 'recovered-'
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

/** Ports with a stored sound document of the project `a` and nothing to recover. */
async function portsWithStoredProject(): Promise<TestPorts> {
  const ports = createTestPorts()
  await placeDocument(ports, PROJECT_ID, currentBytes())
  return ports
}

/** Ports with a stored project and the recovery snapshot that a crash left behind. */
async function portsAfterACrash(): Promise<TestPorts> {
  const ports = await portsWithStoredProject()
  await writeReadableCopy(ports)
  return ports
}

async function autosaveNames(ports: TestPorts, prefix: string): Promise<string[]> {
  const names = await namesIn(ports.root, AUTOSAVE_PATH)
  return names.filter((name) => name.startsWith(prefix))
}

/** The one rolling snapshot of the project: its name, its time, and its bytes. */
async function onlyRollingCopy(ports: TestPorts) {
  const [name, ...others] = await autosaveNames(ports, ROLLING_PREFIX)
  if (name === undefined || others.length > 0) throw new Error('Expected one rolling snapshot')
  return {
    name,
    recoveredName: name.replace(ROLLING_PREFIX, RECOVERED_PREFIX),
    bytes: await ports.root.readFile(`${AUTOSAVE_PATH}/${name}`),
  }
}

async function restoredName(handle: DocumentHandle): Promise<string> {
  return handleOf(await restoreSnapshot(handle)).session.getProject().meta.name
}

/** Ends each held save, also one that starts meanwhile, until `work` has settled. */
async function endSavesUntilSettled(gate: SaveGate, work: Promise<unknown>): Promise<void> {
  const settlement = settlementOf(work)
  let ended = 0
  while (settlement().status === 'pending' && ended < gate.started()) {
    gate.endOldestSave()
    ended += 1
    await settle()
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
