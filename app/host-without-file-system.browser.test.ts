import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deleteProject, listProjectCards, reconcileIndex, type SessionPorts } from '../session'
import { failureOf, workspaceRequest } from '../session/handle/handle-test-kit'
import { sampleRecord } from '../storage/project-index/project-record-test-kit'
import {
  clearProjectIndex,
  clearProjectStores,
  refuseOriginPrivateFileSystem,
} from '../storage/browser-storage-test-support'
import { clearFileSystemUse } from '../storage/opfs/file-system-use-test-support'
import { contentHashOf, projectReferring } from '../storage/zip/zip-test-kit'
import { createSessionPorts } from './create-session-ports'

const PROJECT_ID = 'host-without-file-system'
const ASSET_BYTES = Uint8Array.of(4, 5, 6)

async function clearStores(): Promise<void> {
  clearFileSystemUse()
  await clearProjectIndex()
  await clearProjectStores({ projectIds: [], assetHashes: [] })
}

beforeEach(async () => {
  await clearStores()
  refuseOriginPrivateFileSystem()
})

afterEach(async () => {
  vi.restoreAllMocks()
  await clearStores()
})

async function cardIds(ports: SessionPorts): Promise<string[]> {
  return (await listProjectCards(ports)).map((card) => card.id)
}

describe('a browser whose file system never opens', () => {
  it('does not find an unknown address', async () => {
    const { ports } = await createSessionPorts()

    expect(await failureOf(ports, workspaceRequest('never-stored'))).toEqual({ kind: 'not-found' })
  })

  it('removes the assets that only a deleted project used', async () => {
    const { ports, libraryAssets } = await createSessionPorts()
    const contentHash = await contentHashOf(ASSET_BYTES)
    await libraryAssets.put(contentHash, ASSET_BYTES)
    const project = projectReferring([{ scope: 'user', contentHash }])
    await ports.workspace.save(PROJECT_ID, project)
    await reconcileIndex(ports)

    const request = { id: PROJECT_ID, libraryHashes: new Set<string>() }
    const result = await deleteProject(ports, undefined, request)

    expect(result).toEqual({ ok: true, currentClosed: false, removedAssets: [contentHash] })
    expect(await libraryAssets.has(contentHash)).toBe(false)
  })

  it('drops the record of a gone project at the next start, and shows no card of it', async () => {
    const first = await createSessionPorts()
    await first.ports.index.put(sampleRecord({ id: 'deleted-halfway' }))

    const { ports } = await createSessionPorts()

    expect(await reconcileIndex(ports)).toEqual([])
    expect(await cardIds(ports)).toEqual([])
  })
})
