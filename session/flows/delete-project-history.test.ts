import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { removeFurniture } from '../../core'
import { createTestPorts, openOrThrow, workspaceRequest } from '../handle/handle-test-kit'
import type { TestPorts } from '../handle/handle-test-kit'
import type { DocumentHandle } from '../handle/handle-types'
import { FIRST_ID, SECOND_ID } from './card-flows-test-kit'
import { deleteProject } from './delete-project'
import {
  EMPTY_LIBRARY,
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

/**
 * The project to delete uses `own` and `model`. The second project places the model only when
 * `secondUsesModel` is true.
 */
async function scenario({ secondUsesModel }: { secondUsesModel: boolean }) {
  const ports = createTestPorts()
  const own = await putInPool(ports, 'only the deleted project uses')
  const model = await putInPool(ports, 'the model of a piece of furniture')
  await storeUsing(ports, FIRST_ID, [own, model])
  await storeUsing(ports, SECOND_ID, secondUsesModel ? [model] : [])
  return { ports, own, model }
}

const deleteFirst = (ports: TestPorts, current?: DocumentHandle) =>
  deleteProject(ports, current, { id: FIRST_ID, libraryHashes: EMPTY_LIBRARY })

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

async function expectNoAssetRemoved(ports: TestPorts, current?: DocumentHandle) {
  const before = await poolHashes(ports)

  const result = await deleteFirst(ports, current)

  expect(result).toEqual({ ok: true, currentClosed: false, removedAssets: [] })
  expect(await poolHashes(ports)).toEqual(before)
  expect((await ports.workspace.storedFiles(FIRST_ID)).size).toBe(0)
}

describe('a delete while the open project has steps in its history', () => {
  it('keeps the model of a removed piece that undo can bring back', async () => {
    const { ports, own, model } = await scenario({ secondUsesModel: true })
    const handle = await openOrThrow(ports, workspaceRequest(SECOND_ID))
    removeThePiece(handle)
    await handle.save()

    const result = await deleteFirst(ports, handle)
    handle.session.undo()

    expect(result).toEqual({ ok: true, currentClosed: false, removedAssets: [own] })
    expect(placedHashes(handle)).toEqual([model])
    expect(await poolHashes(ports)).toEqual([model])
    await handle.close()
  })

  it('keeps the model of an undone piece that redo can bring back', async () => {
    const { ports, own, model } = await scenario({ secondUsesModel: false })
    const handle = await openOrThrow(ports, workspaceRequest(SECOND_ID))
    placeFurnitureUsing(handle, model)
    handle.session.undo()

    const result = await deleteFirst(ports, handle)
    handle.session.redo()

    expect(result).toEqual({ ok: true, currentClosed: false, removedAssets: [own] })
    expect(placedHashes(handle)).toEqual([model])
    expect(await poolHashes(ports)).toEqual([model])
    await handle.close()
  })

  it('removes the unused asset that the undo steps of the deleted project hold', async () => {
    const { ports, own, model } = await scenario({ secondUsesModel: true })
    const handle = await openOrThrow(ports, workspaceRequest(FIRST_ID))
    placeFurnitureUsing(handle, model)

    const result = await deleteFirst(ports, handle)

    expect(result).toEqual({ ok: true, currentClosed: true, removedAssets: [own] })
    expect(await poolHashes(ports)).toEqual([model])
  })
})

describe('a delete while projects are locked', () => {
  it('removes no asset while another project is open in a second tab', async () => {
    const { ports } = await scenario({ secondUsesModel: false })
    await storeUsing(ports, THIRD_ID, [])
    const secondTab = createTestPorts({ root: ports.root, lockRegistry: ports.lockRegistry })
    const hold = await secondTab.locks.tryAcquire(THIRD_ID)
    expect(hold).toBeDefined()

    await expectNoAssetRemoved(ports)
  })

  it('removes no asset when a second tab holds a third project beside the open one', async () => {
    const { ports } = await scenario({ secondUsesModel: false })
    await storeUsing(ports, THIRD_ID, [])
    const handle = await openOrThrow(ports, workspaceRequest(SECOND_ID))
    const secondTab = createTestPorts({ root: ports.root, lockRegistry: ports.lockRegistry })
    const hold = await secondTab.locks.tryAcquire(THIRD_ID)
    expect(hold).toBeDefined()

    await expectNoAssetRemoved(ports, handle)
    await handle.close()
  })

  it('keeps the model that another tab saves and closes while the delete reads', async () => {
    const { ports, model } = await scenario({ secondUsesModel: false })
    const { root, lockRegistry, index } = ports
    const secondTab = createTestPorts({ root, lockRegistry, index })
    const handle = await openOrThrow(secondTab, workspaceRequest(SECOND_ID))
    placeFurnitureUsing(handle, model)
    const readIndex = index.all.bind(index)
    let saved = false
    vi.spyOn(index, 'all').mockImplementationOnce(async () => {
      const records = await readIndex()
      saved = (await handle.save()).ok
      await handle.close()
      return records
    })

    const result = await deleteFirst(ports)

    expect(saved).toBe(true)
    expect(result.ok).toBe(true)
    expect(await poolHashes(ports)).toContain(model)
  })

  it('removes the unused assets while only the deleted and the open project are locked', async () => {
    const { ports, own, model } = await scenario({ secondUsesModel: false })
    const handle = await openOrThrow(ports, workspaceRequest(SECOND_ID))

    const result = await deleteFirst(ports, handle)

    expect(result).toMatchObject({ ok: true })
    expect(result.ok && inOrder(result.removedAssets)).toEqual(inOrder([own, model]))
    expect(await poolHashes(ports)).toEqual([])
    await handle.close()
  })

  it('removes no asset, and still deletes, when the held locks cannot be listed', async () => {
    const { ports } = await scenario({ secondUsesModel: false })
    vi.spyOn(ports.locks, 'heldIds').mockRejectedValue(new Error('listing failed'))

    await expectNoAssetRemoved(ports)
  })
})
