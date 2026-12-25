import { afterEach, describe, expect, it, vi } from 'vitest'
import { createEmptyProject } from '../core'
import { IndexedDbProjectStore } from '../storage'
import { fakeFileSystemRoot } from '../storage/fs/fake-file-system-root-test-support'
import { resolveProjectStorage } from './resolve-project-store'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('The lookup of the project storage', () => {
  it('rejects with an error on a host with neither the origin private file system nor IndexedDB', async () => {
    vi.stubGlobal('navigator', {})
    vi.stubGlobal('indexedDB', undefined)

    await expect(resolveProjectStorage()).rejects.toThrow(/neither/)
  })

  it('resolves on a host with IndexedDB alone', async () => {
    vi.stubGlobal('navigator', {})
    vi.stubGlobal('indexedDB', {})

    const storage = await resolveProjectStorage()

    expect(storage.store).toBeInstanceOf(IndexedDbProjectStore)
    expect(storage.assets).toBeDefined()
  })
})

function refused(): Promise<never> {
  return Promise.reject(new DOMException('the file system did not answer', 'UnknownError'))
}

describe('The lookup of the project storage when the file system fails to answer', () => {
  it('works on the root of the attempt that answers, and asks for no further one', async () => {
    const root = fakeFileSystemRoot()
    const getDirectory = vi.fn(async () => root.handle).mockImplementationOnce(refused)
    vi.stubGlobal('navigator', { storage: { getDirectory } })
    vi.stubGlobal('indexedDB', undefined)

    const storage = await resolveProjectStorage()
    const project = createEmptyProject({
      name: 'Retried house',
      units: 'imperial',
      period: 'modern',
      appVersion: '0.0.0',
    })
    await storage.store.save('retried', project)

    expect((await storage.store.list()).map((summary) => summary.id)).toEqual(['retried'])
    expect(getDirectory).toHaveBeenCalledTimes(2)
  })

  it('takes IndexedDB after three attempts that each fail', async () => {
    const getDirectory = vi.fn(refused)
    vi.stubGlobal('navigator', { storage: { getDirectory } })
    vi.stubGlobal('indexedDB', {})

    const storage = await resolveProjectStorage()

    expect(storage.store).toBeInstanceOf(IndexedDbProjectStore)
    expect(getDirectory).toHaveBeenCalledTimes(3)
  })

  it('misses no project in a browser that has no file system at all', async () => {
    vi.stubGlobal('navigator', {})
    vi.stubGlobal('indexedDB', {})

    const storage = await resolveProjectStorage()

    expect(storage.store.mayMissProjects).toBe(false)
  })
})
