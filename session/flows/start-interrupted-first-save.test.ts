import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createEmptyProject } from '../../core'
import { settle } from '../autosave/save-gate-test-kit'
import { IN_WORKSPACE, openOrThrow } from '../handle/handle-test-kit'
import type { TestPorts } from '../handle/handle-test-kit'
import {
  INTERRUPTED_ID,
  SNAPSHOT_TIME,
  portsAfterAnInterruptedSave,
  reloadOf,
} from '../handle/interrupted-first-save-test-kit'
import { listProjectCards } from '../projects/project-cards'
import {
  NEW_PROJECT_ID_PATTERN,
  placeSound,
  rebuildPorts,
  soundRecordOf,
} from '../projects/rebuild-test-kit'
import { startProject } from './start'

const SAVED_ID = 'saved'
const ONE_MINUTE_MS = 60_000
const BEFORE_THE_SNAPSHOT = new Date(SNAPSHOT_TIME - ONE_MINUTE_MS).toISOString()
const AFTER_THE_SNAPSHOT = new Date(SNAPSHOT_TIME + ONE_MINUTE_MS).toISOString()
const LATER_STILL = new Date(SNAPSHOT_TIME + 2 * ONE_MINUTE_MS).toISOString()

const create = () =>
  createEmptyProject({ name: 'New', units: 'metric', period: 'modern', appVersion: '0.0.0' })

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})
afterEach(() => {
  vi.restoreAllMocks()
})

async function addSavedProject(ports: TestPorts, lastUsedAt: string): Promise<void> {
  await placeSound(ports, [SAVED_ID])
  await ports.index.put(soundRecordOf(SAVED_ID, { lastUsedAt }))
}

/** One start of the browser: the request of the start, and the handle that it opens. */
async function startAndOpen(ports: TestPorts) {
  const request = await startProject(ports, create)
  const handle = await openOrThrow(ports, request)
  await settle()
  return { request, handle }
}

/** The start and the open of a first tab, which ends after `answer` without an edit. */
async function firstTab(
  ports: TestPorts,
  answer: 'discard' | 'none',
): Promise<{ readonly openedId: string }> {
  const { handle } = await startAndOpen(ports)
  if (answer === 'discard') await handle.snapshots.discardRecoveredCopy()
  await settle()
  return { openedId: handle.id }
}

describe('a start after an interrupted first save', () => {
  it('asks for that project with a document to create when it is the only project', async () => {
    const ports = await portsAfterAnInterruptedSave()

    const request = await startProject(ports, create)

    expect(request).toEqual({ id: INTERRUPTED_ID, location: IN_WORKSPACE, create })
  })

  it('asks for that project over a saved project that was used before the snapshot', async () => {
    const ports = await portsAfterAnInterruptedSave()
    await addSavedProject(ports, BEFORE_THE_SNAPSHOT)

    const request = await startProject(ports, create)

    expect(request).toEqual({ id: INTERRUPTED_ID, location: IN_WORKSPACE, create })
  })

  it('asks for a saved project that was used after the snapshot, whatever the record of the interrupted one says', async () => {
    const ports = await portsAfterAnInterruptedSave()
    await addSavedProject(ports, AFTER_THE_SNAPSHOT)
    const record = await ports.index.get(INTERRUPTED_ID)
    await ports.index.put({ ...record!, lastUsedAt: LATER_STILL })

    const request = await startProject(ports, create)

    expect(request).toEqual({ id: SAVED_ID, location: IN_WORKSPACE, create })
  })
})

describe('a start when the never-saved projects cannot be looked up', () => {
  const failTheLookup = (ports: TestPorts) => {
    ports.workspace.recoverableProjects = () => Promise.reject(new Error('the lookup failed'))
  }

  it('asks for the latest saved project', async () => {
    const ports = rebuildPorts()
    await addSavedProject(ports, BEFORE_THE_SNAPSHOT)
    failTheLookup(ports)

    const request = await startProject(ports, create)

    expect(request).toEqual({ id: SAVED_ID, location: IN_WORKSPACE, create })
  })

  it('asks for a new project when the index holds no record', async () => {
    const ports = rebuildPorts()
    failTheLookup(ports)

    const request = await startProject(ports, create)

    expect(request).toEqual({ id: request.id, location: IN_WORKSPACE, create })
    expect(request.id).toMatch(NEW_PROJECT_ID_PATTERN)
  })
})

describe('the start after the tab of a recovery ended without an edit', () => {
  it('opens a new project after a discard, and lists no card of the discarded one', async () => {
    const ports = await portsAfterAnInterruptedSave()
    const first = await firstTab(ports, 'discard')
    const reloaded = reloadOf(ports)

    const { handle } = await startAndOpen(reloaded)

    expect(first.openedId).toBe(INTERRUPTED_ID)
    expect(handle.id).toMatch(NEW_PROJECT_ID_PATTERN)
    const cards = await listProjectCards(reloaded, handle.id)
    expect(cards.map((card) => card.id)).not.toContain(INTERRUPTED_ID)
  })

  it('opens the older saved project after a discard', async () => {
    const ports = await portsAfterAnInterruptedSave()
    await addSavedProject(ports, BEFORE_THE_SNAPSHOT)
    const first = await firstTab(ports, 'discard')

    const { handle } = await startAndOpen(reloadOf(ports))

    expect(first.openedId).toBe(INTERRUPTED_ID)
    expect(handle.id).toBe(SAVED_ID)
  })

  it('offers the recovery again when the prompt got no answer', async () => {
    const ports = await portsAfterAnInterruptedSave()
    await firstTab(ports, 'none')

    const { handle } = await startAndOpen(reloadOf(ports))

    expect(handle.id).toBe(INTERRUPTED_ID)
    expect(await handle.snapshots.restorableCopyTime()).toBe(SNAPSHOT_TIME)
  })
})
