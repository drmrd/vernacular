import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { soundProject } from '../../tests/storage/conformance/conformance-documents'
import { settle } from '../autosave/save-gate-test-kit'
import {
  IN_FOLDER,
  createTestPorts,
  failSaves,
  openOrThrow,
  recordOf,
  workspaceRequest,
} from '../handle/handle-test-kit'
import type { TestPorts } from '../handle/handle-test-kit'
import type { DocumentHandle } from '../handle/handle-types'
import { FIRST_ID, SECOND_ID } from './card-flows-test-kit'
import { deleteProject } from './delete-project'
import {
  EMPTY_LIBRARY,
  FOLDER_ID,
  changeRecord,
  inOrder,
  placeFurnitureUsing,
  poolHashes,
  putInPool,
  storeFolderProject,
  storeUsing,
} from './delete-project-test-kit'

const NEW_ID = 'new-and-never-stored'
const AN_OLDER_TIME = '2000-01-01T00:00:00.000Z'

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

const deleteTheFirst = (ports: TestPorts, open: DocumentHandle) =>
  deleteProject(ports, open, { id: FIRST_ID, libraryHashes: EMPTY_LIBRARY })

/**
 * The second project is open. Its stored file names `storedOnly`, its live document names
 * `liveOnly` instead, and it can no longer be saved. The first project uses both and `onlyFirst`.
 */
async function openProjectThatDiffersFromItsFile() {
  const ports = createTestPorts({ durable: true })
  const onlyFirst = await putInPool(ports, 'only the deleted project uses')
  const storedOnly = await putInPool(ports, 'that only the stored file names')
  const liveOnly = await putInPool(ports, 'that only the live document names')
  await storeUsing(ports, FIRST_ID, [onlyFirst, storedOnly, liveOnly])
  const open = await openSecondApartFromItsFile(ports, storedOnly, liveOnly)
  return { ports, open, onlyFirst, storedOnly, liveOnly }
}

/** Opens the second project, stores it with `storedOnly`, then has it use `liveOnly` instead, unsaved. */
async function openSecondApartFromItsFile(
  ports: TestPorts,
  storedOnly: string,
  liveOnly: string,
): Promise<DocumentHandle> {
  await storeUsing(ports, SECOND_ID, [])
  const open = await openOrThrow(ports, workspaceRequest(SECOND_ID))
  placeFurnitureUsing(open, storedOnly)
  await open.save()
  expect((await recordOf(ports, SECOND_ID))?.assetHashes).toEqual([storedOnly])
  open.session.undo()
  placeFurnitureUsing(open, liveOnly)
  failSaves(ports.workspace)
  return open
}

describe('the assets of a delete while the open project cannot be saved', () => {
  it('keeps what the stored file or the live document of the open project names', async () => {
    const { ports, open, onlyFirst, storedOnly, liveOnly } =
      await openProjectThatDiffersFromItsFile()

    const result = await deleteTheFirst(ports, open)

    expect(result).toEqual({ ok: true, currentClosed: false, removedAssets: [onlyFirst] })
    expect(await poolHashes(ports)).toEqual(inOrder([storedOnly, liveOnly]))
  })

  it('removes no asset when the record of the open project does not match its stored file', async () => {
    const { ports, open } = await openProjectThatDiffersFromItsFile()
    await changeRecord(ports, SECOND_ID, { lastChangedAt: AN_OLDER_TIME })
    const before = await poolHashes(ports)

    const result = await deleteTheFirst(ports, open)

    expect(result).toEqual({ ok: true, currentClosed: false, removedAssets: [] })
    expect(await poolHashes(ports)).toEqual(before)
  })

  it('removes what the stored file and the live document name when the open project is deleted', async () => {
    const ports = createTestPorts({ durable: true })
    const storedOnly = await putInPool(ports, 'that only the stored file names')
    const liveOnly = await putInPool(ports, 'that only the live document names')
    const open = await openSecondApartFromItsFile(ports, storedOnly, liveOnly)

    const result = await deleteProject(ports, open, {
      id: SECOND_ID,
      libraryHashes: EMPTY_LIBRARY,
    })

    if (!result.ok) throw new Error(`Expected the delete to succeed: ${JSON.stringify(result)}`)
    expect(result.currentClosed).toBe(true)
    expect(inOrder(result.removedAssets)).toEqual(inOrder([storedOnly, liveOnly]))
    expect(await poolHashes(ports)).toEqual([])
  })
})

/** The first project, stored with two assets. */
async function firstProjectWithTwoAssets() {
  const ports = createTestPorts()
  const onlyFirst = await putInPool(ports, 'only the deleted project uses')
  const shared = await putInPool(ports, 'that the open project names too')
  await storeUsing(ports, FIRST_ID, [onlyFirst, shared])
  return { ports, onlyFirst, shared }
}

/** Opens a new project whose first save fails, so that the workspace does not list it. */
async function openNeverStored(ports: TestPorts): Promise<DocumentHandle> {
  failSaves(ports.workspace)
  const request = { ...workspaceRequest(NEW_ID), create: () => soundProject() }
  return openOrThrow(ports, request)
}

/** Opens a project of a folder that can no longer be written. */
async function openUnwritableFolder(ports: TestPorts): Promise<DocumentHandle> {
  const directory = await storeFolderProject(ports)
  const open = await openOrThrow(ports, { id: FOLDER_ID, location: IN_FOLDER })
  vi.spyOn(directory, 'writeFile').mockRejectedValue(new Error('the folder is full'))
  return open
}

describe.each([
  ['a new project that was never stored', openNeverStored],
  ['a folder project', openUnwritableFolder],
])('a delete while %s is open and cannot be saved', (_kind, openIt) => {
  it('removes what only the deleted project used, and keeps what the open one names', async () => {
    const { ports, onlyFirst, shared } = await firstProjectWithTwoAssets()
    const open = await openIt(ports)
    placeFurnitureUsing(open, shared)
    await settle()

    const result = await deleteTheFirst(ports, open)

    expect(result).toEqual({ ok: true, currentClosed: false, removedAssets: [onlyFirst] })
    expect(await poolHashes(ports)).toEqual([shared])
    expect((await ports.workspace.list()).map((listed) => listed.id)).toEqual([])
  })
})
