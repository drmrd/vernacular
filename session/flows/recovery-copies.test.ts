import { afterEach, describe, expect, it, vi } from 'vitest'
import { createTestPorts, placeDocument } from '../handle/handle-test-kit'
import type { TestPorts } from '../handle/handle-test-kit'
import {
  OTHER_ID,
  PROJECT_ID,
  mixedPaintBytes,
  placeFolderProject,
  placeInWorkspace,
  soundBytes,
} from './open-failed-test-kit'
import { listRecoveryCopies } from './recovery-copies'

const SNAPSHOT_PATH = '.house-autosave/snapshot-1764000000000.json'
const LIST_FAILURE = 'The directory did not answer'
const COPIES_FAILURE = 'The copies did not answer'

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
