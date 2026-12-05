// @vitest-environment node
// Hashes assets with the real digest.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renameProject } from '../../core'
import { DirectoryAssetCache } from '../../storage'
import {
  NOT_JSON,
  treeOf,
  writeBackup,
  writeOlderBackup,
} from '../../storage/documents/document-store-test-kit'
import { contentHashOf } from '../../storage/zip/zip-test-kit'
import {
  IN_WORKSPACE,
  createTestPorts,
  handleOf,
  placeDocument,
  storedProject,
} from '../handle/handle-test-kit'
import type { TestPorts } from '../handle/handle-test-kit'
import { documentReferring } from '../handle/second-file-test-kit'
import { IMAGE } from './import-file-test-kit'
import {
  OTHER_ID,
  PROJECT_ID,
  mixedPaintBytes,
  openAnotherProject,
  placeFolderProject,
  placeInWorkspace,
  soundBytes,
  storedIds,
} from './open-failed-test-kit'
import { listRecoveryCopies, openRecoveryCopyAsNew } from './recovery-copies'
import {
  RECOVERY_COPY_NAME,
  SNAPSHOT_PATH,
  listedCopy,
  listedCopyOfKind,
} from './recovery-copies-test-kit'

const LIST_FAILURE = 'The directory did not answer'
const COPIES_FAILURE = 'The copies did not answer'
const KEPT_NAME = 'Edited after the refusal'

afterEach(() => {
  vi.restoreAllMocks()
})

/** What a listing shows of each copy: its path, kind, and whether it opens. */
function summaryOf(result: Awaited<ReturnType<typeof listRecoveryCopies>>) {
  if (!result.ok) throw new Error(`Expected a listing: ${JSON.stringify(result.failure)}`)
  return result.copies.map(({ path, kind, verdict }) => ({ path, kind, verdict }))
}

/** A project that does not open, with a sound rolling snapshot beside it in the workspace. */
async function workspaceWithSnapshot(ports: TestPorts): Promise<void> {
  await placeInWorkspace(ports, mixedPaintBytes())
  await ports.root.writeFile(`${PROJECT_ID}/${SNAPSHOT_PATH}`, soundBytes())
}

describe('listing the recovery copies of a stored project', () => {
  it('lists the copies of a workspace project that did not open', async () => {
    const ports = createTestPorts()
    await workspaceWithSnapshot(ports)

    const result = await listRecoveryCopies(ports, PROJECT_ID)

    expect(summaryOf(result)).toEqual([
      { path: SNAPSHOT_PATH, kind: 'rolling-snapshot', verdict: { opens: true } },
    ])
  })

  it('lists the copies kept in a folder project', async () => {
    const ports = createTestPorts()
    const folder = await placeFolderProject(ports, mixedPaintBytes())
    await folder.writeFile(SNAPSHOT_PATH, soundBytes())

    const result = await listRecoveryCopies(ports, PROJECT_ID)

    expect(summaryOf(result)).toEqual([
      { path: SNAPSHOT_PATH, kind: 'rolling-snapshot', verdict: { opens: true } },
    ])
  })

  it('lists the copies of a workspace project when a sibling project directory cannot be listed', async () => {
    const ports = createTestPorts()
    await workspaceWithSnapshot(ports)
    await placeDocument(ports, OTHER_ID, mixedPaintBytes())
    const listUnfiltered = ports.root.list.bind(ports.root)
    vi.spyOn(ports.root, 'list').mockImplementation((prefix) =>
      prefix === OTHER_ID || prefix.startsWith(`${OTHER_ID}/`)
        ? Promise.reject(new Error(LIST_FAILURE))
        : listUnfiltered(prefix),
    )

    const result = await listRecoveryCopies(ports, PROJECT_ID)

    expect(summaryOf(result)).toEqual([
      { path: SNAPSHOT_PATH, kind: 'rolling-snapshot', verdict: { opens: true } },
    ])
  })

  it.each(['assets', 'a/b'])(
    'gives not-found for the id "%s", which cannot name a project',
    async (id) => {
      const ports = createTestPorts()
      await workspaceWithSnapshot(ports)
      await ports.root.writeFile(`assets/${'a'.repeat(64)}`, soundBytes())

      expect(await listRecoveryCopies(ports, id)).toEqual({
        ok: false,
        failure: { kind: 'not-found' },
      })
    },
  )

  it('gives not-found for an id that no record or store knows', async () => {
    const ports = createTestPorts()
    await workspaceWithSnapshot(ports)

    const result = await listRecoveryCopies(ports, 'zzz')

    expect(result).toEqual({ ok: false, failure: { kind: 'not-found' } })
  })

  it('gives storage-unavailable when the listing rejects, and still resolves', async () => {
    const ports = createTestPorts()
    await workspaceWithSnapshot(ports)
    vi.spyOn(ports.root, 'list').mockRejectedValue(new Error(LIST_FAILURE))

    const result = await listRecoveryCopies(ports, PROJECT_ID)

    expect(result).toEqual({
      ok: false,
      failure: { kind: 'storage-unavailable', message: expect.stringContaining(LIST_FAILURE) },
    })
  })

  it('lists the copies of the second project that a store holds', async () => {
    const ports = createTestPorts()
    await workspaceWithSnapshot(ports)
    await placeDocument(ports, OTHER_ID, mixedPaintBytes())
    await ports.root.writeFile(`${OTHER_ID}/${SNAPSHOT_PATH}`, soundBytes())

    const result = await listRecoveryCopies(ports, OTHER_ID)

    expect(summaryOf(result)).toEqual([
      { path: SNAPSHOT_PATH, kind: 'rolling-snapshot', verdict: { opens: true } },
    ])
  })

  it('gives not-found for an id that a store of two projects does not hold', async () => {
    const ports = createTestPorts()
    await workspaceWithSnapshot(ports)
    await placeDocument(ports, OTHER_ID, mixedPaintBytes())

    const result = await listRecoveryCopies(ports, 'zzz')

    expect(result).toEqual({ ok: false, failure: { kind: 'not-found' } })
  })

  it('gives folder-unavailable when the request to reopen the folder finds it gone', async () => {
    const ports = createTestPorts()
    await placeFolderProject(ports, mixedPaintBytes())
    ports.folders.setPermission(PROJECT_ID, 'prompt')
    vi.spyOn(ports.folders, 'reopen').mockResolvedValue('missing')

    const result = await listRecoveryCopies(ports, PROJECT_ID)

    expect(result).toEqual({ ok: false, failure: { kind: 'folder-unavailable' } })
  })

  it('gives folder-permission when the access to the folder is denied', async () => {
    const ports = createTestPorts()
    await placeFolderProject(ports, mixedPaintBytes())
    ports.folders.setPermission(PROJECT_ID, 'denied')

    const result = await listRecoveryCopies(ports, PROJECT_ID)

    expect(result).toEqual({ ok: false, failure: { kind: 'folder-permission' } })
  })

  it('gives storage-unavailable when the copies of the project cannot be read', async () => {
    const ports = createTestPorts()
    await workspaceWithSnapshot(ports)
    vi.spyOn(ports.workspace, 'recoveryCopies').mockRejectedValue(new Error(COPIES_FAILURE))

    const result = await listRecoveryCopies(ports, PROJECT_ID)

    expect(result).toEqual({
      ok: false,
      failure: { kind: 'storage-unavailable', message: expect.stringContaining(COPIES_FAILURE) },
    })
  })
})

describe('opening a recovery copy as a new project', () => {
  it('opens a copy that passes as a new project and adds a second project', async () => {
    const ports = createTestPorts()
    await workspaceWithSnapshot(ports)
    const copy = await listedCopy(ports, PROJECT_ID, SNAPSHOT_PATH)

    const result = await openRecoveryCopyAsNew(ports, undefined, { id: PROJECT_ID, copy })

    expect(result).toMatchObject({ ok: true, stored: true })
    const handle = handleOf(result)
    expect(handle.id).not.toBe(PROJECT_ID)
    expect(handle.session.getProject().meta.name).toBe(RECOVERY_COPY_NAME)
    expect((await storedProject(ports.workspace, handle.id)).meta.name).toBe(RECOVERY_COPY_NAME)
    expect(await storedIds(ports)).toEqual(expect.arrayContaining([PROJECT_ID, handle.id]))
    expect(await storedIds(ports)).toHaveLength(2)
  })

  it('leaves the stored bytes of the failed project and of every copy identical', async () => {
    const ports = createTestPorts()
    await workspaceWithSnapshot(ports)
    await writeOlderBackup(ports.root)
    const before = await treeOf(ports.root, PROJECT_ID)
    const sound = await listedCopy(ports, PROJECT_ID, SNAPSHOT_PATH)
    const older = await listedCopyOfKind(ports, PROJECT_ID, 'pre-migration')

    const openedSound = await openRecoveryCopyAsNew(ports, undefined, {
      id: PROJECT_ID,
      copy: sound,
    })
    const openedOlder = await openRecoveryCopyAsNew(ports, undefined, {
      id: PROJECT_ID,
      copy: older,
    })

    expect(openedSound.ok).toBe(true)
    expect(openedOlder.ok).toBe(true)
    expect(await treeOf(ports.root, PROJECT_ID)).toEqual(before)
  })

  it("opens a copy of a folder project in this browser with the folder's assets", async () => {
    const ports = createTestPorts()
    const folder = await placeFolderProject(ports, mixedPaintBytes())
    const imageHash = await contentHashOf(IMAGE)
    await folder.writeFile(SNAPSHOT_PATH, documentReferring([imageHash]))
    await new DirectoryAssetCache(folder).put(imageHash, IMAGE)
    const copy = await listedCopy(ports, PROJECT_ID, SNAPSHOT_PATH)

    const result = await openRecoveryCopyAsNew(ports, undefined, { id: PROJECT_ID, copy })

    expect(result).toMatchObject({ ok: true, missingAssets: [] })
    const handle = handleOf(result)
    expect(handle.location).toEqual(IN_WORKSPACE)
    expect(await storedIds(ports)).toContain(handle.id)
    expect(await ports.workspace.assets(handle.id).get(imageHash)).toEqual(IMAGE)
  })

  it('refuses a copy that changed since the list and writes nothing', async () => {
    const ports = createTestPorts()
    await workspaceWithSnapshot(ports)
    const copy = await listedCopy(ports, PROJECT_ID, SNAPSHOT_PATH)
    await ports.root.writeFile(`${PROJECT_ID}/${SNAPSHOT_PATH}`, mixedPaintBytes())
    const before = await treeOf(ports.root)

    const result = await openRecoveryCopyAsNew(ports, undefined, { id: PROJECT_ID, copy })

    expect(result).toEqual({ ok: false, failure: { kind: 'copy-changed' } })
    expect(await treeOf(ports.root)).toEqual(before)
    expect(await storedIds(ports)).toEqual([PROJECT_ID])
  })

  it('keeps the open project when the copy changed', async () => {
    const ports = createTestPorts()
    await workspaceWithSnapshot(ports)
    const current = await openAnotherProject(ports)
    const copy = await listedCopy(ports, PROJECT_ID, SNAPSHOT_PATH)
    await ports.root.writeFile(`${PROJECT_ID}/${SNAPSHOT_PATH}`, mixedPaintBytes())

    await openRecoveryCopyAsNew(ports, current, { id: PROJECT_ID, copy })

    current.session.dispatch(renameProject(KEPT_NAME))
    expect(current.session.getProject().meta.name).toBe(KEPT_NAME)
    expect(await ports.locks.heldIds()).toEqual(new Set([OTHER_ID]))
  })

  it('refuses a copy that does not open', async () => {
    const ports = createTestPorts()
    await workspaceWithSnapshot(ports)
    await writeBackup(ports.root, 'unreadable-previous', NOT_JSON)
    const copy = await listedCopyOfKind(ports, PROJECT_ID, 'unreadable-previous')

    const result = await openRecoveryCopyAsNew(ports, undefined, { id: PROJECT_ID, copy })

    expect(result).toEqual({ ok: false, failure: { kind: 'copy-changed' } })
    expect(await storedIds(ports)).toEqual([PROJECT_ID])
  })

  it('never rejects when the store cannot be found', async () => {
    const ports = createTestPorts()
    const folder = await placeFolderProject(ports, mixedPaintBytes())
    await folder.writeFile(SNAPSHOT_PATH, soundBytes())
    const copy = await listedCopy(ports, PROJECT_ID, SNAPSHOT_PATH)
    ports.folders.setPermission(PROJECT_ID, 'prompt')
    vi.spyOn(ports.folders, 'reopen').mockResolvedValue('missing')

    const result = await openRecoveryCopyAsNew(ports, undefined, { id: PROJECT_ID, copy })

    expect(result).toEqual({ ok: false, failure: { kind: 'folder-unavailable' } })
  })

  it('never rejects when reading the copy throws, and keeps the open project', async () => {
    const ports = createTestPorts()
    await workspaceWithSnapshot(ports)
    const current = await openAnotherProject(ports)
    const copy = await listedCopy(ports, PROJECT_ID, SNAPSHOT_PATH)
    vi.spyOn(ports.workspace, 'readRecoveryCopy').mockRejectedValue(new Error(COPIES_FAILURE))

    const result = await openRecoveryCopyAsNew(ports, current, { id: PROJECT_ID, copy })

    expect(result).toEqual({
      ok: false,
      failure: { kind: 'storage-unavailable', message: expect.stringContaining(COPIES_FAILURE) },
    })
    expect(await ports.locks.heldIds()).toEqual(new Set([OTHER_ID]))
  })
})
