import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createEmptyProject } from '../core'
import {
  createOpfsProjectStore,
  InMemoryProjectIndex,
  type WorkspaceDocumentStore,
} from '../storage'
import { clearFileSystemUse } from '../storage/opfs/file-system-use-test-support'
import { resolveProjectStorage } from './resolve-project-store'

// The two directories of the browser are replaced, so that each durable store can save here.
vi.mock('../storage/fs/file-system-directory', async () => {
  const { InMemoryDirectory } = await import('../storage/fs/in-memory-directory')
  return Object.fromEntries([['FileSystemDirectory', InMemoryDirectory]])
})
vi.mock('../storage/indexeddb/indexeddb-directory', async (importOriginal) => {
  const { InMemoryDirectory } = await import('../storage/fs/in-memory-directory')
  const original = await importOriginal<object>()
  return { ...original, ...Object.fromEntries([['IndexedDbDirectory', InMemoryDirectory]]) }
})

const BUILD = { appVersion: 'the-running-build' }
const HOST_WITH_OPFS = { storage: { getDirectory: async () => ({}) } }
const HOST_WHOSE_OPFS_FAILS = {
  storage: {
    getDirectory: () => Promise.reject(new DOMException('no answer', 'UnknownError')),
  },
}

beforeEach(() => {
  clearFileSystemUse()
})

afterEach(() => {
  vi.unstubAllGlobals()
  clearFileSystemUse()
})

async function storeOn(navigator: object): Promise<WorkspaceDocumentStore> {
  vi.stubGlobal('navigator', navigator)
  vi.stubGlobal('indexedDB', { databases: async () => [{ name: 'vernacular', version: 2 }] })
  return (await resolveProjectStorage(new InMemoryProjectIndex(), BUILD)).store
}

describe('the durable stores of the browser', () => {
  it.each([
    ['the lookup on a host with the private file system', () => storeOn(HOST_WITH_OPFS)],
    ['the lookup on a host with IndexedDB alone', () => storeOn({})],
    [
      'the lookup on a host whose private file system does not answer',
      () => storeOn(HOST_WHOSE_OPFS_FAILS),
    ],
    [
      'the store of the private file system',
      () => {
        vi.stubGlobal('navigator', HOST_WITH_OPFS)
        return createOpfsProjectStore(BUILD)
      },
    ],
  ])('write the build they are given: %s', async (_from, create) => {
    const store = await create()
    const project = createEmptyProject({
      name: 'House of an older build',
      units: 'metric',
      period: 'victorian',
      appVersion: 'an-older-build',
    })

    await store.save('a', project)

    expect(await store.read('a')).toMatchObject({
      ok: true,
      value: { project: { meta: BUILD } },
    })
  })
})
