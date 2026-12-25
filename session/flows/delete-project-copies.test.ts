import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CURRENT_SCHEMA_VERSION } from '../../core'
import { SnapshotStore, SubdirectoryPort } from '../../storage'
import { backupNameOf } from '../../storage/documents/document-store-test-kit'
import { projectReferring } from '../../storage/zip/zip-test-kit'
import { bytesOf } from '../../tests/fixtures/projects/versions/fixture-documents'
import { NOT_JSON } from '../../tests/storage/conformance/conformance-documents'
import { createTestPorts } from '../handle/handle-test-kit'
import type { TestPorts } from '../handle/handle-test-kit'
import {
  documentOfNewerVersionReferring,
  documentReferring,
  placeSecondFile,
} from '../handle/second-file-test-kit'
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
const SNAPSHOT_TIME = 1764000000000
const SNAPSHOT_FILE = `.house-autosave/snapshot-${SNAPSHOT_TIME}.json`
const BEFORE_UNDERLAY_SOURCES = 6

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

/** The saved document of the project to delete uses `own` and `image`. No other document uses either. */
async function projectToDelete() {
  const ports = createTestPorts()
  const own = await putInPool(ports, 'only the deleted project uses')
  const image = await putInPool(ports, 'the image that a copy names')
  await storeUsing(ports, FIRST_ID, [own, image])
  return { ports, own, image }
}

const imageOf = (contentHash: string) => projectReferring([], [{ scope: 'user', contentHash }])

function snapshotsOf(ports: TestPorts, id: string): SnapshotStore {
  return new SnapshotStore(new SubdirectoryPort(ports.root, id), { now: () => SNAPSHOT_TIME })
}

/** A backup of the schema version that held the image of an underlay on the underlay itself. */
function olderDocumentWithImage(contentHash: string): Uint8Array {
  const underlay = { id: 'traced', image: { scope: 'user', contentHash } }
  return bytesOf({
    meta: { schemaVersion: BEFORE_UNDERLAY_SOURCES },
    floors: [{ underlays: [underlay] }],
  })
}

function rejectListingOf(ports: TestPorts, path: string): void {
  const list = ports.root.list.bind(ports.root)
  ports.root.list = (prefix) =>
    prefix === path ? Promise.reject(new Error('listing failed')) : list(prefix)
}

const deleteFirst = (ports: TestPorts) =>
  deleteProject(ports, undefined, { id: FIRST_ID, libraryHashes: EMPTY_LIBRARY })

async function expectOnlyImageStays(ports: TestPorts, own: string, image: string) {
  const result = await deleteFirst(ports)

  expect(result).toMatchObject({ ok: true, removedAssets: [own] })
  expect(await poolHashes(ports)).toEqual([image])
}

async function expectNoAssetRemoved(ports: TestPorts) {
  const before = await poolHashes(ports)

  const result = await deleteFirst(ports)

  expect(result).toEqual({ ok: true, currentClosed: false, removedAssets: [] })
  expect(await poolHashes(ports)).toEqual(before)
  expect((await ports.workspace.storedFiles(FIRST_ID)).size).toBe(0)
}

describe('a delete when a copy of another project names an asset', () => {
  it('keeps the image that a recovery snapshot names after the saved document dropped it', async () => {
    const { ports, own, image } = await projectToDelete()
    await snapshotsOf(ports, SECOND_ID).writeSnapshot(imageOf(image))
    await storeUsing(ports, SECOND_ID, [])

    await expectOnlyImageStays(ports, own, image)

    const restored = await snapshotsOf(ports, SECOND_ID).restore()
    const source = restored?.floors[0]?.underlays[0]?.source
    expect(source?.kind).toBe('raster')
    if (source?.kind !== 'raster') return
    expect(await poolHashes(ports)).toContain(source.image.contentHash)
  })

  it('keeps the image that only a backup names', async () => {
    const { ports, own, image } = await projectToDelete()
    const bytes = documentReferring([image])
    const name = await backupNameOf('pre-migration', CURRENT_SCHEMA_VERSION, bytes)
    await ports.root.writeFile(`${SECOND_ID}/.house-backups/${name}`, bytes)
    await storeUsing(ports, SECOND_ID, [])

    await expectOnlyImageStays(ports, own, image)
  })

  it('keeps the image that a backup of an older schema version holds on the underlay', async () => {
    const { ports, own, image } = await projectToDelete()
    const bytes = olderDocumentWithImage(image)
    const name = await backupNameOf('pre-migration', BEFORE_UNDERLAY_SOURCES, bytes)
    await ports.root.writeFile(`${SECOND_ID}/.house-backups/${name}`, bytes)
    await storeUsing(ports, SECOND_ID, [])

    await expectOnlyImageStays(ports, own, image)
  })

  it('removes the assets that the copies of the deleted project alone name', async () => {
    const { ports, own, image } = await projectToDelete()
    await snapshotsOf(ports, FIRST_ID).writeSnapshot(imageOf(image))

    const result = await deleteFirst(ports)

    expect(result).toMatchObject({ ok: true, removedAssets: expect.arrayContaining([own, image]) })
    expect(await poolHashes(ports)).toEqual([])
  })

  it('reads no copy when no asset is a candidate for removal', async () => {
    const ports = createTestPorts()
    await storeUsing(ports, FIRST_ID, [])
    await storeUsing(ports, SECOND_ID, [])
    await snapshotsOf(ports, SECOND_ID).writeSnapshot(imageOf('named-by-a-copy'))
    const reads = vi.spyOn(ports.workspace, 'storedFiles')

    const result = await deleteFirst(ports)

    expect(result).toMatchObject({ ok: true, removedAssets: [] })
    expect(reads).not.toHaveBeenCalled()
  })
})

describe('a delete when a project without a document file holds copies', () => {
  it('keeps the image of a never-saved project that has only a snapshot', async () => {
    const { ports, own, image } = await projectToDelete()
    await snapshotsOf(ports, NEVER_SAVED_ID).writeSnapshot(imageOf(image))

    await expectOnlyImageStays(ports, own, image)
  })

  it('keeps the image of a never-saved project whose only snapshot is of a newer schema version', async () => {
    const { ports, own, image } = await projectToDelete()
    const bytes = documentOfNewerVersionReferring(image)
    await ports.root.writeFile(`${NEVER_SAVED_ID}/${SNAPSHOT_FILE}`, bytes)

    await expectOnlyImageStays(ports, own, image)
  })

  it('keeps the image of a project whose first save was interrupted and left an empty document', async () => {
    const { ports, image } = await projectToDelete()
    await snapshotsOf(ports, NEVER_SAVED_ID).writeSnapshot(imageOf(image))
    await ports.root.writeFile(`${NEVER_SAVED_ID}/vernacular.json`, new Uint8Array())

    const result = await deleteFirst(ports)

    expect(result.ok).toBe(true)
    expect(await poolHashes(ports)).toContain(image)
  })

  it('keeps the image that a second document file without a main one names', async () => {
    const { ports, own, image } = await projectToDelete()
    await placeSecondFile(ports, NEVER_SAVED_ID, documentReferring([image]))

    await expectOnlyImageStays(ports, own, image)
  })
})

describe('a delete when it is not known what a project needs', () => {
  it('removes no asset when a copy is not a JSON object', async () => {
    const { ports } = await projectToDelete()
    await storeUsing(ports, SECOND_ID, [])
    await ports.root.writeFile(`${SECOND_ID}/${SNAPSHOT_FILE}`, NOT_JSON)

    await expectNoAssetRemoved(ports)
  })

  it('does not count an empty file as a copy', async () => {
    const { ports } = await projectToDelete()
    await storeUsing(ports, SECOND_ID, [])
    await ports.root.writeFile(`${SECOND_ID}/${SNAPSHOT_FILE}`, new Uint8Array())

    const result = await deleteFirst(ports)

    expect(result).toMatchObject({ ok: true })
    expect(await poolHashes(ports)).toEqual([])
  })

  it('does not count a file beside the document of a saved project as a copy', async () => {
    const { ports } = await projectToDelete()
    await storeUsing(ports, SECOND_ID, [])
    await ports.root.writeFile(`${SECOND_ID}/notes.txt`, NOT_JSON)

    const result = await deleteFirst(ports)

    expect(result).toMatchObject({ ok: true })
    expect(await poolHashes(ports)).toEqual([])
  })

  it('removes no asset, and still deletes, when the read of a copy rejects', async () => {
    const { ports } = await projectToDelete()
    await storeUsing(ports, SECOND_ID, [])
    await ports.root.writeFile(`${SECOND_ID}/${SNAPSHOT_FILE}`, documentReferring([]))
    const read = ports.root.readFile.bind(ports.root)
    ports.root.readFile = (path) =>
      path === `${SECOND_ID}/${SNAPSHOT_FILE}`
        ? Promise.reject(new Error('read failed'))
        : read(path)

    await expectNoAssetRemoved(ports)
  })

  it('removes no asset, and still deletes, when the projects without a document cannot be listed', async () => {
    const { ports } = await projectToDelete()
    vi.spyOn(ports.workspace, 'idsWithoutDocument').mockRejectedValue(new Error('listing failed'))

    await expectNoAssetRemoved(ports)
  })

  it('removes no asset, and still deletes, when the autosave folder of a never-saved project cannot be listed', async () => {
    const { ports } = await projectToDelete()
    await snapshotsOf(ports, NEVER_SAVED_ID).writeSnapshot(imageOf('another'))
    rejectListingOf(ports, `${NEVER_SAVED_ID}/.house-autosave`)

    await expectNoAssetRemoved(ports)
  })

  it('fails before it removes anything when the folder of a never-saved project cannot be listed', async () => {
    const { ports, own, image } = await projectToDelete()
    await snapshotsOf(ports, NEVER_SAVED_ID).writeSnapshot(imageOf(image))
    rejectListingOf(ports, NEVER_SAVED_ID)

    const result = await deleteFirst(ports)

    expect(result).toMatchObject({ ok: false, failure: { kind: 'storage-unavailable' } })
    expect(await poolHashes(ports)).toEqual(inOrder([own, image]))
    expect((await ports.workspace.storedFiles(FIRST_ID)).size).toBeGreaterThan(0)
  })
})
