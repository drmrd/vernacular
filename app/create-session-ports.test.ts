import { describe, it, expect, vi, afterEach } from 'vitest'
import { createEmptyProject, type CodecOptions } from '../core'
import { version } from '../package.json'
import { IndexedDbProjectIndex, InMemoryProjectIndex, hasSwitchedToMemory } from '../storage'
import { fakeStorage } from '../storage/lasting-storage-test-support'
import { sampleRecord } from '../storage/project-index/project-record-test-kit'
import { createSessionPorts, createTemporarySessionPorts } from './create-session-ports'
import { resolveProjectStorage } from './resolve-project-store'

vi.mock('./resolve-project-store', async () => {
  const storage = await import('../storage')
  return {
    resolveProjectStorage: vi.fn(async (_index: unknown, options?: CodecOptions) => ({
      store: new storage.InMemoryProjectStore(undefined, options),
      assets: new storage.InMemoryAssetCache(),
    })),
  }
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('the ports that the builder gives', () => {
  it('the temporary ports keep their index in memory, apart from the index of any other call', async () => {
    const first = createTemporarySessionPorts().ports
    const second = createTemporarySessionPorts().ports

    await first.index.put(sampleRecord())

    expect(first.index).toBeInstanceOf(InMemoryProjectIndex)
    expect(second.index).toBeInstanceOf(InMemoryProjectIndex)
    expect(await first.index.all()).toEqual([sampleRecord()])
    expect(await second.index.all()).toEqual([])
  })

  it('the build of the ports is the version of the package', () => {
    expect(createTemporarySessionPorts().ports.build).toBe(version)
  })

  it.each([
    ['durable', async () => (await createSessionPorts()).ports],
    ['temporary', async () => createTemporarySessionPorts().ports],
  ])('the workspace of the %s ports writes the version of the package', async (_kind, build) => {
    const { workspace } = await build()
    const project = createEmptyProject({
      name: 'House of an older build',
      units: 'metric',
      period: 'victorian',
      appVersion: 'an-older-build',
    })

    await workspace.save('a', project)

    expect(await workspace.read('a')).toMatchObject({
      ok: true,
      value: { project: { meta: { appVersion: version } } },
    })
  })

  it('the durable ports answer from memory, with one warning, when the browser index cannot be read', async () => {
    await expect(new IndexedDbProjectIndex().all()).rejects.toBeInstanceOf(Error)
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)

    const { ports } = await createSessionPorts()

    expect(await ports.index.all()).toEqual([])
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0]?.some((argument) => argument instanceof Error)).toBe(true)
  })

  it('the index of the durable ports says that it switched after the read that failed', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { ports } = await createSessionPorts()

    await ports.index.all()

    expect(hasSwitchedToMemory(ports.index)).toBe(true)
  })

  it('the lookup of the storage gets the index that the durable ports hold', async () => {
    const { ports } = await createSessionPorts()

    expect(vi.mocked(resolveProjectStorage).mock.lastCall?.[0]).toBe(ports.index)
  })

  it('rejects when the lookup of the storage rejects', async () => {
    const failure = new Error('no storage backend')
    vi.mocked(resolveProjectStorage).mockRejectedValueOnce(failure)

    await expect(createSessionPorts()).rejects.toBe(failure)
  })

  it('the workspace of the temporary ports does not outlive the tab', () => {
    expect(createTemporarySessionPorts().ports.workspace.durable).toBe(false)
  })
})

describe('the request for lasting storage that the builder hands in', () => {
  it('the durable ports ask this browser to keep its storage, and not while they are built', async () => {
    const storage = fakeStorage()
    vi.stubGlobal('navigator', storage.host.navigator)

    const { ports } = await createSessionPorts()
    expect(storage.persist).not.toHaveBeenCalled()
    await ports.requestLastingStorage()

    expect(storage.persist).toHaveBeenCalledTimes(1)
  })

  it('the temporary ports, which keep nothing in the browser, never ask', async () => {
    const storage = fakeStorage()
    vi.stubGlobal('navigator', storage.host.navigator)

    await createTemporarySessionPorts().ports.requestLastingStorage()

    expect(storage.persist).not.toHaveBeenCalled()
  })
})
