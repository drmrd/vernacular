// @vitest-environment node
// Hashes files with the real digest.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  groundStory,
  planFileBytes,
  projectWithFloors,
  upperStory,
} from '../../core/model/shared-floor-id-test-support'
import type { Floor } from '../../core/model/types'
import { OLD_FIELD } from '../../core/repairs/repairs-test-kit'
import { createTestPorts, handleOf, workspaceRequest } from '../handle/handle-test-kit'
import type { DocumentHandle, HandleNotice } from '../handle/handle-types'
import { openSecondFileAsNew } from './choose-kept-file'
import { choiceOf, storeProject } from './choose-kept-file-test-kit'
import { importFile } from './import-file'
import { openRepairedAsNew, replaceWithRepaired } from './open-failed'
import {
  PROJECT_ID,
  offerOf,
  placeInWorkspace,
  repairedCopyRequest,
  replaceRequest,
  soundBytes,
  storedBytes,
} from './open-failed-test-kit'
import { openRecoveryCopyAsNew } from './recovery-copies'
import { SNAPSHOT_PATH, listedCopy } from './recovery-copies-test-kit'
import { restoreSnapshot } from './restore-snapshot'
import { openStored } from './restore-snapshot-test-kit'

/** A plan file whose two stories have one floor id. */
function sharedIdBytes(): Uint8Array {
  return planFileBytes(projectWithFloors(groundStory(), upperStory()))
}

/** The same file with a field that the format does not define, so that it opens only repaired. */
function brokenSharedIdBytes(): Uint8Array {
  const project = projectWithFloors(groundStory(), upperStory())
  Object.assign(project.meta, { [OLD_FIELD]: 1 })
  return planFileBytes(project)
}

function ownIdStories(): Floor[] {
  return [groundStory(), { ...upperStory(), id: 'floor-upper' }]
}

function ownIdBytes(): Uint8Array {
  return planFileBytes(projectWithFloors(...ownIdStories()))
}

function expectStoredStoriesAndNoNotice(handle: DocumentHandle): void {
  const notices: HandleNotice[] = []
  handle.onNotice((notice) => notices.push(notice))

  expect(handle.session.getProject().floors).toEqual(ownIdStories())
  expect(notices).not.toContain('floor-id-replaced')
}

function expectBothStoriesAndNotice(handle: DocumentHandle): void {
  const [ground, upper] = handle.session.getProject().floors
  const notices: HandleNotice[] = []
  handle.onNotice((notice) => notices.push(notice))

  expect(ground).toEqual(groundStory())
  expect(upper).toEqual({ ...upperStory(), id: upper?.id })
  expect(upper?.id).not.toBe(ground?.id)
  expect(notices).toEqual(['floor-id-replaced'])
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

describe('a repaired copy of a plan file whose floors share an id', () => {
  it('keeps both stories and says that a floor got a new id, on an import', async () => {
    const file = { name: 'house.json', bytes: brokenSharedIdBytes(), applyRepair: true }

    const handle = handleOf(await importFile(createTestPorts(), undefined, file))

    expectBothStoriesAndNotice(handle)
  })

  it('keeps both stories and says that a floor got a new id, after a failed open', async () => {
    const ports = createTestPorts()
    await placeInWorkspace(ports, brokenSharedIdBytes())
    const offer = await offerOf(ports, workspaceRequest(PROJECT_ID))

    const result = await openRepairedAsNew(ports, undefined, repairedCopyRequest(offer))

    expectBothStoriesAndNotice(handleOf(result))
  })
})

describe('a replace of a stored plan file whose floors share an id with its repair', () => {
  // The file on disk gets the new id with the next save, as after any open.
  it('keeps both stories, on screen and stored, and says that a floor got a new id', async () => {
    const ports = createTestPorts()
    await placeInWorkspace(ports, brokenSharedIdBytes())
    const offer = await offerOf(ports, workspaceRequest(PROJECT_ID))

    const handle = handleOf(await replaceWithRepaired(ports, undefined, replaceRequest(offer)))

    expectBothStoriesAndNotice(handle)
    const stored = JSON.parse(new TextDecoder().decode(await storedBytes(ports)))
    expect(stored.floors).toEqual([groundStory(), upperStory()])
  })
})

describe('other opens of a kept document whose floors share an id', () => {
  it('a restore of a snapshot says that a floor got a new id', async () => {
    const { handle: current } = await openStored()
    await current.snapshots.writeSnapshot(projectWithFloors(groundStory(), upperStory()))

    const handle = handleOf(await restoreSnapshot(current))

    expectBothStoriesAndNotice(handle)
  })

  it('a second plan file opened as a new project says that a floor got a new id', async () => {
    const ports = createTestPorts()
    await storeProject(ports, 'both-readable', sharedIdBytes())

    const result = await openSecondFileAsNew(ports, undefined, await choiceOf(ports))

    expectBothStoriesAndNotice(handleOf(result))
  })

  it('a recovery copy opened as a new project says that a floor got a new id', async () => {
    const ports = createTestPorts()
    await placeInWorkspace(ports, soundBytes())
    await ports.root.writeFile(`${PROJECT_ID}/${SNAPSHOT_PATH}`, sharedIdBytes())
    const copy = await listedCopy(ports, PROJECT_ID, SNAPSHOT_PATH)

    const result = await openRecoveryCopyAsNew(ports, undefined, { id: PROJECT_ID, copy })

    expectBothStoriesAndNotice(handleOf(result))
  })
})

describe('opens of a kept document whose floors have ids of their own', () => {
  it('a second plan file opened as a new project says nothing about floor ids', async () => {
    const ports = createTestPorts()
    await storeProject(ports, 'both-readable', ownIdBytes())

    const result = await openSecondFileAsNew(ports, undefined, await choiceOf(ports))

    expectStoredStoriesAndNoNotice(handleOf(result))
  })

  it('a recovery copy opened as a new project says nothing about floor ids', async () => {
    const ports = createTestPorts()
    await placeInWorkspace(ports, soundBytes())
    await ports.root.writeFile(`${PROJECT_ID}/${SNAPSHOT_PATH}`, ownIdBytes())
    const copy = await listedCopy(ports, PROJECT_ID, SNAPSHOT_PATH)

    const result = await openRecoveryCopyAsNew(ports, undefined, { id: PROJECT_ID, copy })

    expectStoredStoriesAndNoNotice(handleOf(result))
  })
})
