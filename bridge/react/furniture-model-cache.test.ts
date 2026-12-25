import { describe, expect, it, vi, afterEach } from 'vitest'

import { createFurnitureModelCache } from './furniture-model-cache'

const flushMicrotasks = () => new Promise((resolve) => setTimeout(resolve, 0))

afterEach(() => {
  vi.restoreAllMocks()
})

describe('furniture model cache loading', () => {
  it('loads a model to ready and notifies', async () => {
    const template = { tag: 'sofa-model' }
    const cache = createFurnitureModelCache({
      resolve: async () => new Uint8Array([1]),
      parse: async () => template,
      dispose: () => {},
    })
    const ref = { scope: 'user', contentHash: 'h1' } as const
    let changes = 0
    cache.onChange(() => {
      changes += 1
    })
    cache.request(ref)
    expect(cache.get('h1')?.status).toBe('loading')
    await flushMicrotasks()
    expect(cache.get('h1')).toEqual({ status: 'ready', template })
    expect(changes).toBe(1)
  })

  it('deduplicates concurrent requests for the same hash', async () => {
    let resolves = 0
    const cache = createFurnitureModelCache({
      resolve: async () => {
        resolves += 1
        return new Uint8Array([1])
      },
      parse: async () => ({ tag: 'model' }),
      dispose: () => {},
    })
    const ref = { scope: 'user', contentHash: 'h1' } as const
    cache.request(ref)
    cache.request(ref)
    await flushMicrotasks()
    expect(resolves).toBe(1)
  })
})

describe('furniture model cache failure', () => {
  it('settles a failed load to failed, warns, and does not break other loads', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const cache = createFurnitureModelCache({
      resolve: async (ref) => (ref.contentHash === 'bad' ? undefined : new Uint8Array([1])),
      parse: async () => ({ tag: 'model' }),
      dispose: () => {},
    })
    cache.request({ scope: 'user', contentHash: 'bad' })
    cache.request({ scope: 'user', contentHash: 'good' })
    await flushMicrotasks()
    expect(cache.get('bad')?.status).toBe('failed')
    expect(cache.get('good')?.status).toBe('ready')
    expect(warn).toHaveBeenCalled()
  })
})

describe('furniture model cache concurrency', () => {
  it('caps concurrent parses', async () => {
    const gates: Array<() => void> = []
    let active = 0
    let maxActive = 0
    const cache = createFurnitureModelCache({
      resolve: async () => new Uint8Array([1]),
      parse: () =>
        new Promise((resolve) => {
          active += 1
          maxActive = Math.max(maxActive, active)
          gates.push(() => {
            active -= 1
            resolve({ tag: 'model' })
          })
        }),
      dispose: () => {},
      maxConcurrent: 2,
    })
    for (const hash of ['a', 'b', 'c', 'd']) cache.request({ scope: 'user', contentHash: hash })
    await flushMicrotasks()
    expect(maxActive).toBe(2)
    while (gates.length > 0) {
      const gate = gates.shift()
      if (gate) gate()
      await flushMicrotasks()
    }
    expect(cache.get('d')?.status).toBe('ready')
  })
})

describe('furniture model cache eviction', () => {
  it('evicts and disposes an unreferenced template past the cap', async () => {
    const disposed: Array<{ tag: string }> = []
    const t1 = { tag: 'a' }
    const t2 = { tag: 'b' }
    const templates = [t1, t2]
    const cache = createFurnitureModelCache({
      resolve: async () => new Uint8Array([1]),
      parse: async () => templates.shift() ?? t2,
      dispose: (model) => {
        disposed.push(model)
      },
      maxTemplates: 1,
    })
    cache.request({ scope: 'user', contentHash: 'a' })
    await flushMicrotasks()
    cache.request({ scope: 'user', contentHash: 'b' })
    await flushMicrotasks()
    cache.markLiveHashes(['b'])
    expect(disposed).toContain(t1)
    expect(cache.get('a')).toBeUndefined()
    expect(cache.get('b')?.status).toBe('ready')
  })
})

describe('furniture model cache teardown', () => {
  it('drops a late completion after dispose and frees templates', async () => {
    let release: (model: { tag: string }) => void = () => {}
    const t = { tag: 'x' }
    const disposed: Array<{ tag: string }> = []
    const cache = createFurnitureModelCache({
      resolve: async () => new Uint8Array([1]),
      parse: (): Promise<{ tag: string }> =>
        new Promise((resolve) => {
          release = resolve
        }),
      dispose: (model) => {
        disposed.push(model)
      },
    })
    let changesAfterDispose = 0
    cache.request({ scope: 'user', contentHash: 'h' })
    await flushMicrotasks()
    cache.onChange(() => {
      changesAfterDispose += 1
    })
    cache.dispose()
    release(t) // late parse completion, arrives after dispose
    await flushMicrotasks()
    expect(cache.get('h')).toBeUndefined()
    expect(disposed).toContain(t)
    expect(changesAfterDispose).toBe(0)
  })
})

const LOADS_AT_ONCE = 4

/** A cache whose every load waits for the test, which settles them in the order they began. */
function gatedCache(maxConcurrent = LOADS_AT_ONCE) {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  const loads: Array<{ hash: string; deliver: (bytes: Uint8Array | undefined) => void }> = []
  const cache = createFurnitureModelCache({
    resolve: (ref) =>
      new Promise<Uint8Array | undefined>((deliver) => {
        loads.push({ hash: ref.contentHash, deliver })
      }),
    parse: async () => ({ tag: 'model' }),
    dispose: () => {},
    maxConcurrent,
  })
  return {
    cache,
    request: (...hashes: string[]) => {
      for (const contentHash of hashes) cache.request({ scope: 'user', contentHash })
    },
    settle: async (outcome: 'file' | 'no file') => {
      await flushMicrotasks()
      loads.shift()?.deliver(outcome === 'file' ? new Uint8Array([1]) : undefined)
      await flushMicrotasks()
    },
    waiting: () => loads.map((load) => load.hash),
    status: (hash: string) => cache.get(hash)?.status,
  }
}

describe('furniture model cache retry of a settled model', () => {
  it('loads a failed model again each time it is retried, with a notice as each load ends', async () => {
    const { cache, request, settle, status } = gatedCache()
    const noticed: Array<string | undefined> = []
    cache.onChange(() => noticed.push(status('h1')))
    request('h1')
    await settle('no file')

    cache.retry('h1')
    expect(status('h1')).toBe('loading')
    await settle('no file')
    cache.retry('h1')
    await settle('file')

    expect(status('h1')).toBe('ready')
    expect(noticed.filter((seen) => seen !== 'loading')).toEqual(['failed', 'failed', 'ready'])
  })

  it('does nothing on a retry of a model it never requested or already holds', async () => {
    const { cache, request, settle, waiting, status } = gatedCache()
    request('h1')
    await settle('file')

    cache.retry('h1')
    cache.retry('unknown')
    await flushMicrotasks()

    expect(waiting()).toEqual([])
    expect(status('h1')).toBe('ready')
    expect(cache.get('unknown')).toBeUndefined()
  })

  it('still loads nothing when a failed model is only requested again', async () => {
    const { request, settle, waiting, status } = gatedCache()
    request('h1')
    await settle('no file')

    request('h1')
    await flushMicrotasks()

    expect(waiting()).toEqual([])
    expect(status('h1')).toBe('failed')
  })
})

type GatedCache = ReturnType<typeof gatedCache>['cache']

const RETRIES = [
  ['retry', (cache: GatedCache) => cache.retry('h1')],
  ['retryFailed', (cache: GatedCache) => cache.retryFailed()],
] as const

describe.each(RETRIES)('furniture model cache %s during a load', (_name, retry) => {
  it('loads once more when the running load fails, however often it was asked', async () => {
    const { cache, request, settle, waiting, status } = gatedCache()
    request('h1')
    retry(cache)
    retry(cache)
    await flushMicrotasks()
    expect(waiting()).toEqual(['h1'])

    await settle('no file')
    expect(waiting()).toEqual(['h1'])

    await settle('no file')
    expect(waiting()).toEqual([])
    expect(status('h1')).toBe('failed')
  })

  it('loads no second time when the running load succeeds', async () => {
    const { cache, request, settle, waiting, status } = gatedCache()
    request('h1')
    retry(cache)

    await settle('file')

    expect(waiting()).toEqual([])
    expect(status('h1')).toBe('ready')
  })
})

describe('furniture model cache retry of all failed models', () => {
  it('loads every failed model again, no more at a time than the limit', async () => {
    const { cache, request, settle, waiting, status } = gatedCache(2)
    request('a', 'b', 'c', 'd')
    for (const outcome of ['no file', 'no file', 'no file', 'file'] as const) await settle(outcome)

    cache.retryFailed()
    await flushMicrotasks()
    expect(waiting()).toHaveLength(2)
    expect(['a', 'b', 'c', 'd'].map(status)).toEqual(['loading', 'loading', 'loading', 'ready'])

    await settle('file')
    expect(waiting()).toHaveLength(2)
    await settle('file')
    await settle('file')
    expect(waiting()).toEqual([])
    expect(['a', 'b', 'c'].map(status)).toEqual(['ready', 'ready', 'ready'])
  })

  it('loads nothing more once it is disposed', async () => {
    const { cache, request, settle, waiting } = gatedCache()
    request('failed', 'loading')
    await settle('no file')
    cache.retry('loading')

    cache.dispose()
    cache.retry('failed')
    cache.retryFailed()
    await settle('no file')

    expect(waiting()).toEqual([])
  })
})
