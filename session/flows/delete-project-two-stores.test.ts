import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { InMemoryProjectStore, SnapshotStore, SubdirectoryPort } from '../../storage'
import { InMemoryDirectory } from '../../storage/fs/in-memory-directory'
import { OTHER_STORE_SUFFIX, spanDirectories } from '../../storage/fs/spanning-directory'
import { projectReferring } from '../../storage/zip/zip-test-kit'
import { createTestPorts } from '../handle/handle-test-kit'
import type { TestPorts } from '../handle/handle-test-kit'
import { reconcileIndex } from '../projects/reconcile-index'
import { FIRST_ID, SECOND_ID } from './card-flows-test-kit'
import { deleteProject } from './delete-project'
import {
  EMPTY_LIBRARY,
  inOrder,
  poolHashes,
  putInPool,
  storeUsing,
} from './delete-project-test-kit'

const NEVER_SAVED_ID = 'never-saved'
const TWIN_ID = `${FIRST_ID}${OTHER_STORE_SUFFIX}`

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})
afterEach(() => {
  vi.restoreAllMocks()
})

const referring = (...hashes: string[]) =>
  projectReferring(hashes.map((contentHash) => ({ scope: 'user' as const, contentHash })))

/** The first store of a browser, as ports, with two assets in its pool, and an empty second store. */
async function twoStores() {
  const ports = createTestPorts()
  const image = await putInPool(ports, 'the image that a copy in the other store names')
  const own = await putInPool(ports, 'only the deleted project uses')
  return { ports, other: new InMemoryDirectory(), image, own }
}

/** Stores a project that uses no asset under the id of the first project in the other store. */
async function storeNamesake(other: InMemoryDirectory): Promise<void> {
  await new InMemoryProjectStore(other).save(FIRST_ID, referring())
}

/** The ports of a start on both stores. The first project, in the first store, uses `uses`. */
async function started(ports: TestPorts, other: InMemoryDirectory, uses: string[]) {
  await new InMemoryProjectStore(ports.root).save(FIRST_ID, referring(...uses))
  const workspace = new InMemoryProjectStore(await spanDirectories(ports.root, other))
  const both: TestPorts = { ...ports, workspace }
  await reconcileIndex(both)
  return both
}

const deletionOf = (id: string) => ({ id, libraryHashes: EMPTY_LIBRARY })

async function writeSnapshotNaming(root: InMemoryDirectory, id: string, hash: string) {
  await new SnapshotStore(new SubdirectoryPort(root, id)).writeSnapshot(referring(hash))
}

describe('a delete when a copy in the other browser store names an asset', () => {
  it('keeps the image of a never-saved project that the other store holds', async () => {
    const { other, ports, image, own } = await twoStores()
    await writeSnapshotNaming(other, NEVER_SAVED_ID, image)
    const both = await started(ports, other, [own, image])

    const result = await deleteProject(both, undefined, deletionOf(FIRST_ID))

    expect(result).toEqual({ ok: true, currentClosed: false, removedAssets: [own] })
    expect(await poolHashes(ports)).toEqual([image])
  })

  it('keeps the image that a copy of the namesake of the deleted project names', async () => {
    const { other, ports, image, own } = await twoStores()
    await storeNamesake(other)
    await writeSnapshotNaming(other, FIRST_ID, image)
    const both = await started(ports, other, [own, image])
    expect((await both.workspace.list()).map(({ id }) => id)).toEqual([FIRST_ID, TWIN_ID])

    const result = await deleteProject(both, undefined, deletionOf(FIRST_ID))

    expect(result).toEqual({ ok: true, currentClosed: false, removedAssets: [own] })
    expect(await poolHashes(ports)).toEqual([image])
  })

  it('still removes assets later, beside the file that keeps the name of a deleted project', async () => {
    const { other, ports, image, own } = await twoStores()
    await storeNamesake(other)
    const both = await started(ports, other, [])
    await storeUsing(both, SECOND_ID, [own, image])
    await deleteProject(both, undefined, deletionOf(FIRST_ID))
    expect(await both.workspace.idsWithoutDocument()).toEqual([FIRST_ID])

    const result = await deleteProject(both, undefined, deletionOf(SECOND_ID))

    expect(result.ok && inOrder(result.removedAssets)).toEqual(inOrder([own, image]))
    expect(await poolHashes(ports)).toEqual([])
  })
})
