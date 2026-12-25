import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { removeFurniture } from '../../core'
import { SnapshotStore, SubdirectoryPort } from '../../storage'
import { projectReferring } from '../../storage/zip/zip-test-kit'
import { NOT_JSON } from '../../tests/storage/conformance/conformance-documents'
import { createTestPorts, openOrThrow, workspaceRequest } from '../handle/handle-test-kit'
import type { TestPorts } from '../handle/handle-test-kit'
import type { DocumentHandle } from '../handle/handle-types'
import { FIRST_ID, SECOND_ID } from './card-flows-test-kit'
import { deleteProject } from './delete-project'
import {
  EMPTY_LIBRARY,
  fillStorageUntilADelete,
  inOrder,
  placeFurnitureUsing,
  poolHashes,
  putInPool,
  storeUsing,
} from './delete-project-test-kit'

const THIRD_ID = 'third'

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

function piecesOf(handle: DocumentHandle) {
  return handle.session.getProject().floors.flatMap((floor) => floor.furniture)
}

const placedHashes = (handle: DocumentHandle) =>
  piecesOf(handle).map((piece) => piece.assetRef.contentHash)

function removeThePiece(handle: DocumentHandle): void {
  const floor = handle.session.getProject().floors[0]
  const piece = floor?.furniture[0]
  if (floor === undefined || piece === undefined) throw new Error('Expected a placed piece')
  handle.session.dispatch(removeFurniture(floor.id, piece.id))
}

/**
 * The first project uses `own`, `undoable`, `redoable` and `copied`. The second one is open with
 * unsaved changes and cannot be saved. Its stored file and its live document name none of them, one
 * undo step holds `undoable`, and one redo step holds `redoable`. The third project uses none.
 */
async function scenario() {
  const ports = createTestPorts({ durable: true })
  const own = await putInPool(ports, 'only the deleted project uses')
  const undoable = await putInPool(ports, 'that undo can bring back')
  const redoable = await putInPool(ports, 'that redo can bring back')
  const copied = await putInPool(ports, 'that a copy of the third project may name')
  await storeUsing(ports, FIRST_ID, [own, undoable, redoable, copied])
  await storeUsing(ports, SECOND_ID, [])
  await storeUsing(ports, THIRD_ID, [])
  const open = await openOrThrow(ports, workspaceRequest(SECOND_ID))
  placeFurnitureUsing(open, undoable)
  removeThePiece(open)
  placeFurnitureUsing(open, redoable)
  open.session.undo()
  fillStorageUntilADelete(ports.workspace)
  return { ports, open, own, undoable, redoable, copied }
}

const deleteTheFirst = (ports: TestPorts, open: DocumentHandle) =>
  deleteProject(ports, open, { id: FIRST_ID, libraryHashes: EMPTY_LIBRARY })

function snapshotsOf(ports: TestPorts, id: string): SnapshotStore {
  return new SnapshotStore(new SubdirectoryPort(ports.root, id))
}

const secondTabOf = ({ root, lockRegistry }: TestPorts) => createTestPorts({ root, lockRegistry })

async function expectNoAssetRemoved(ports: TestPorts, open: DocumentHandle) {
  const before = await poolHashes(ports)

  const result = await deleteTheFirst(ports, open)

  expect(result).toEqual({ ok: true, currentClosed: false, removedAssets: [] })
  expect(await poolHashes(ports)).toEqual(before)
}

describe('a delete of another project while the open one cannot be saved', () => {
  it('keeps what undo and redo can bring back in the open project', async () => {
    const { ports, open, own, undoable, redoable, copied } = await scenario()

    const result = await deleteTheFirst(ports, open)
    open.session.redo()
    const redone = placedHashes(open)
    open.session.undo()
    open.session.undo()

    if (!result.ok) throw new Error(`Expected the delete to succeed: ${JSON.stringify(result)}`)
    expect(inOrder(result.removedAssets)).toEqual(inOrder([own, copied]))
    expect(await poolHashes(ports)).toEqual(inOrder([undoable, redoable]))
    expect(redone).toEqual([redoable])
    expect(placedHashes(open)).toEqual([undoable])
  })

  it('keeps what a recovery copy of a third project names', async () => {
    const { ports, open, copied } = await scenario()
    const reference = { scope: 'user' as const, contentHash: copied }
    await snapshotsOf(ports, THIRD_ID).writeSnapshot(projectReferring([reference]))

    const result = await deleteTheFirst(ports, open)

    expect(result.ok).toBe(true)
    expect(await poolHashes(ports)).toContain(copied)
  })

  it('removes no asset when a copy of a third project cannot be read', async () => {
    const { ports, open } = await scenario()
    await ports.root.writeFile(`${THIRD_ID}/.house-backups/torn.json`, NOT_JSON)

    await expectNoAssetRemoved(ports, open)
  })

  it('removes no asset while a second tab has a third project open', async () => {
    const { ports, open } = await scenario()
    expect(await secondTabOf(ports).locks.tryAcquire(THIRD_ID)).toBeDefined()

    await expectNoAssetRemoved(ports, open)
  })

  it('holds the lock of the deleted project from the read of the copies to the save after it', async () => {
    const { ports, open } = await scenario()
    const { workspace } = ports
    const takenDuring: Record<string, boolean> = {}
    const tryToTake = async (step: string) => {
      const hold = await secondTabOf(ports).locks.tryAcquire(FIRST_ID)
      takenDuring[step] = hold !== undefined
    }
    const readCopies = workspace.storedFiles.bind(workspace)
    vi.spyOn(workspace, 'storedFiles').mockImplementation(async (id) => {
      await tryToTake('copies')
      return readCopies(id)
    })
    const removeAssets = workspace.removeAssets.bind(workspace)
    vi.spyOn(workspace, 'removeAssets').mockImplementation(async (hashes) => {
      await tryToTake('assets')
      await removeAssets(hashes)
      const save = workspace.save.bind(workspace)
      vi.spyOn(workspace, 'save').mockImplementation(async (...parts) => {
        await tryToTake('save')
        return save(...parts)
      })
    })

    await deleteTheFirst(ports, open)

    expect(takenDuring).toEqual({ copies: false, assets: false, save: false })
    expect([...ports.lockRegistry]).toEqual([SECOND_ID])
  })
})
