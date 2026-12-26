import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createEmptyProject } from '../../core'
import { treeOf } from '../../storage/documents/document-store-test-kit'
import { currentBytes, soundProject } from '../../tests/storage/conformance/conformance-documents'
import { settle } from '../autosave/save-gate-test-kit'
import { listRecoveryCopies } from '../flows/recovery-copies'
import { restoreSnapshot } from '../flows/restore-snapshot'
import { listProjectCards } from '../projects/project-cards'
import {
  IN_FOLDER,
  createTestPorts,
  failureOf,
  handleOf,
  openOrThrow,
  rememberFolder,
  storedProject,
  workspaceRequest,
} from './handle-test-kit'
import type { TestPorts } from './handle-test-kit'
import type { DocumentHandle, HandleNotice, OpenRequest } from './handle-types'
import {
  INTERRUPTED_ID,
  PLAN_PATH,
  SNAPSHOT_PATH,
  SNAPSHOT_TIME,
  portsAfterAnInterruptedSave,
} from './interrupted-first-save-test-kit'

const NOT_JSON = new TextEncoder().encode('{ not json')

const create = () =>
  createEmptyProject({ name: 'New', units: 'metric', period: 'modern', appVersion: '0.0.0' })

/** The request of the start for the interrupted project. */
const startRequest: OpenRequest = { ...workspaceRequest(INTERRUPTED_ID), create }

/** The request of a click on its card. */
const cardRequest = workspaceRequest(INTERRUPTED_ID)

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})
afterEach(() => {
  vi.restoreAllMocks()
})

/** Saves the open project and expects an ordinary first save: no trace of the empty file. */
async function expectAnOrdinaryFirstSave(ports: TestPorts, handle: DocumentHandle): Promise<void> {
  const notices: HandleNotice[] = []
  handle.onNotice((notice) => notices.push(notice))

  expect(await handle.save()).toEqual({ ok: true })
  await settle()

  expect((await storedProject(ports.workspace, INTERRUPTED_ID)).meta.name).toBe('New')
  expect(await ports.root.list(`${INTERRUPTED_ID}/.house-backups`)).toEqual([])
  expect(notices).not.toContain('unreadable-file-replaced')
  const [card] = await listProjectCards(ports, INTERRUPTED_ID)
  expect(card?.preview).not.toBe('did-not-open')
  expect((await ports.index.get(INTERRUPTED_ID))?.lastOpen.opened).toBe(true)
}

/** Passes each removal of the plan file to `onRemoval`, and every other removal through. */
function onPlanRemoval(ports: TestPorts, onRemoval: (remove: () => Promise<void>) => unknown) {
  const remove = ports.root.removeFile.bind(ports.root)
  ports.root.removeFile = async (path) => {
    if (path !== PLAN_PATH) return remove(path)
    await onRemoval(() => remove(path))
  }
}

describe('the open that the start asks for after an interrupted first save', () => {
  it('offers the snapshot, and a restore gives its floors', async () => {
    const ports = await portsAfterAnInterruptedSave()

    const handle = await openOrThrow(ports, startRequest)

    expect(await handle.snapshots.isRecoverable()).toBe(true)
    expect(await handle.snapshots.restorableCopyTime()).toBe(SNAPSHOT_TIME)
    const restored = handleOf(await restoreSnapshot(handle))
    expect(restored.session.getProject().floors).toEqual(soundProject().floors)
  })

  it('saves for the first time like a project that was never saved', async () => {
    const ports = await portsAfterAnInterruptedSave()

    const handle = await openOrThrow(ports, startRequest)

    await expectAnOrdinaryFirstSave(ports, handle)
  })

  it('removes the empty plan file while it holds the lock of the project', async () => {
    const ports = await portsAfterAnInterruptedSave()
    const lockHeldAtRemoval: boolean[] = []
    onPlanRemoval(ports, async (remove) => {
      lockHeldAtRemoval.push((await ports.locks.heldIds()).has(INTERRUPTED_ID))
      await remove()
    })

    await openOrThrow(ports, startRequest)

    expect(lockHeldAtRemoval).toEqual([true])
    expect(await ports.root.readFile(PLAN_PATH)).toBeUndefined()
  })

  it('still offers the recovery, and saves as usual, when the empty plan file cannot be removed', async () => {
    const ports = await portsAfterAnInterruptedSave()
    const refusal = new Error('the file cannot be removed')
    let removals = 0
    onPlanRemoval(ports, () => {
      removals += 1
      return Promise.reject(refusal)
    })

    const handle = await openOrThrow(ports, startRequest)

    expect(removals).toBe(1)
    expect(vi.mocked(console.error).mock.calls.flat()).toContain(refusal)
    expect(await handle.snapshots.restorableCopyTime()).toBe(SNAPSHOT_TIME)
    await expectAnOrdinaryFirstSave(ports, handle)
  })

  it('gives no notice about the project that it starts anew', async () => {
    const ports = await portsAfterAnInterruptedSave()
    const notices: HandleNotice[] = []

    const handle = await openOrThrow(ports, startRequest)
    handle.onNotice((notice) => notices.push(notice))
    await settle()

    expect(notices).toEqual([])
  })

  it('reports unavailable storage, and removes nothing, when the snapshot cannot be read', async () => {
    const ports = await portsAfterAnInterruptedSave()
    const read = ports.root.readFile.bind(ports.root)
    ports.root.readFile = (path) =>
      path === `${INTERRUPTED_ID}/${SNAPSHOT_PATH}`
        ? Promise.reject(new Error('the snapshot cannot be read'))
        : read(path)
    let removals = 0
    onPlanRemoval(ports, (remove) => {
      removals += 1
      return remove()
    })

    expect(await failureOf(ports, startRequest)).toMatchObject({ kind: 'storage-unavailable' })

    expect(removals).toBe(0)
    expect(await ports.root.readFile(PLAN_PATH)).toEqual(new Uint8Array())
  })
})

describe('a click on the card of a project whose first save was interrupted', () => {
  it('does not open, lists the snapshot as a recovery copy, and removes nothing', async () => {
    const ports = await portsAfterAnInterruptedSave()
    const before = await treeOf(ports.root)

    expect(await failureOf(ports, cardRequest)).toMatchObject({ kind: 'did-not-open' })

    const listed = await listRecoveryCopies(ports, INTERRUPTED_ID)
    expect(listed).toMatchObject({ ok: true, copies: [{ path: SNAPSHOT_PATH }] })
    expect(await treeOf(ports.root)).toEqual(before)
  })
})

describe('a folder project with an empty plan file beside a snapshot', () => {
  it('does not open for a request with create, and no file of the folder changes', async () => {
    const ports = createTestPorts({ durable: true })
    const folder = await rememberFolder(ports, INTERRUPTED_ID, new Uint8Array())
    await folder.writeFile(SNAPSHOT_PATH, currentBytes())
    const before = await treeOf(folder)

    const failure = await failureOf(ports, { ...startRequest, location: IN_FOLDER })

    expect(failure).toMatchObject({ kind: 'did-not-open' })
    expect(await treeOf(folder)).toEqual(before)
  })
})

describe.each([
  ['no snapshot', undefined],
  ['only an empty snapshot', new Uint8Array()],
  ['only a snapshot that does not decode', NOT_JSON],
])('an empty plan file with %s', (_label, snapshot) => {
  it.each([
    ['the start', startRequest],
    ['a click on the card', cardRequest],
  ])('does not open for %s, and no file changes', async (_from, request) => {
    const ports = await portsAfterAnInterruptedSave()
    await ports.root.removeFile(`${INTERRUPTED_ID}/${SNAPSHOT_PATH}`)
    if (snapshot !== undefined) {
      await ports.root.writeFile(`${INTERRUPTED_ID}/${SNAPSHOT_PATH}`, snapshot)
    }
    const before = await treeOf(ports.root)

    expect(await failureOf(ports, request)).toMatchObject({ kind: 'did-not-open' })

    expect(await treeOf(ports.root)).toEqual(before)
    expect(await ports.root.readFile(PLAN_PATH)).toEqual(new Uint8Array())
  })
})

describe('a plan file that has bytes and is not JSON, beside a snapshot', () => {
  it('does not open for the start, and no file changes', async () => {
    const ports = await portsAfterAnInterruptedSave()
    await ports.root.writeFile(PLAN_PATH, NOT_JSON)
    const before = await treeOf(ports.root)

    expect(await failureOf(ports, startRequest)).toMatchObject({ kind: 'did-not-open' })

    expect(await treeOf(ports.root)).toEqual(before)
  })
})
