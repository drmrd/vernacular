import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createTestPorts } from '../handle/handle-test-kit'
import type { TestPorts } from '../handle/handle-test-kit'
import {
  UNREACHED_FAILURE,
  UNREACHED_ID,
  unreachableStore,
} from '../handle/unreachable-store-test-kit'
import { SECOND_ID } from './card-flows-test-kit'
import { deleteProject } from './delete-project'
import { EMPTY_LIBRARY, poolHashes, putInPool, storeUsing } from './delete-project-test-kit'

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})
afterEach(() => {
  vi.restoreAllMocks()
})

/** Stores `SECOND_ID` in `ports` with an asset that no other project uses. Gives its hash. */
async function storeListedProject(ports: TestPorts): Promise<string> {
  const hash = await putInPool(ports, 'only the listed project uses')
  await storeUsing(ports, SECOND_ID, [hash])
  return hash
}

const deletionOf = (id: string) => ({ id, libraryHashes: EMPTY_LIBRARY })

async function expectRemovedWithoutItsAssets(ports: TestPorts): Promise<void> {
  const hash = await storeListedProject(ports)

  const result = await deleteProject(ports, undefined, deletionOf(SECOND_ID))

  expect(result).toEqual({ ok: true, currentClosed: false, removedAssets: [] })
  expect(await poolHashes(ports)).toEqual([hash])
  expect((await ports.workspace.storedFiles(SECOND_ID)).size).toBe(0)
  expect(await ports.index.get(SECOND_ID)).toBeUndefined()
}

describe('a delete while a store did not answer', () => {
  it('removes a listed project and no asset, beside the record of a project it cannot list', async () => {
    const { silent, record } = await unreachableStore()

    await expectRemovedWithoutItsAssets(silent)

    expect(await silent.index.all()).toEqual([record])
  })

  it('removes no asset when the index names no project that it cannot list', async () => {
    await expectRemovedWithoutItsAssets(createTestPorts({ durable: true, mayMissProjects: true }))
  })

  it('refuses to delete a project that it cannot list, and keeps its record', async () => {
    const { silent, record } = await unreachableStore()

    const result = await deleteProject(silent, undefined, deletionOf(UNREACHED_ID))

    expect(result).toEqual({ ok: false, currentClosed: false, failure: UNREACHED_FAILURE })
    expect(await silent.index.all()).toEqual([record])
    expect([...silent.lockRegistry]).toEqual([])
  })
})

describe('a delete when every store answers', () => {
  it('drops the record of a gone project, and removes the assets that only one used', async () => {
    const { first } = await unreachableStore()
    const later = createTestPorts({ durable: true, index: first.index })
    const hash = await storeListedProject(later)

    expect(await later.index.get(UNREACHED_ID)).toBeUndefined()
    const result = await deleteProject(later, undefined, deletionOf(SECOND_ID))

    expect(result).toEqual({ ok: true, currentClosed: false, removedAssets: [hash] })
    expect(await poolHashes(later)).toEqual([])
  })
})
