import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SHELL_DOCUMENT_TIMEOUT_MS, answerShellDocument } from './answer-shell-request'
import type { AnswerShellDeps } from './answer-shell-request'
import { shellCacheName, type ShellCacheLike, type ShellCacheStorageLike } from './shell-cache'

const BUILD_HASH = '0123456789abcdef'
const OTHER_BUILD_HASH = 'fedcba9876543210'
const OK = 200
const NOT_FOUND = 404
const UNAVAILABLE = 503
const DOCUMENT_URL = 'https://app.test/'

interface FakeCaches {
  readonly storage: ShellCacheStorageLike
  readonly puts: string[]
}

/** Maps a cache name to the body of its `/` entry. */
function fakeCaches(documents: Record<string, string>): FakeCaches {
  const puts: string[] = []
  const storage: ShellCacheStorageLike = {
    keys: () => Promise.resolve(Object.keys(documents)),
    delete: () => Promise.resolve(true),
    open: (cacheName): Promise<ShellCacheLike> => {
      const body = documents[cacheName]
      return Promise.resolve({
        match: (url) => {
          const found = url === '/' && body !== undefined
          return Promise.resolve(found ? new Response(body) : undefined)
        },
        put: (url) => {
          puts.push(url)
          return Promise.resolve()
        },
      })
    },
  }
  return { storage, puts }
}

function depsOf(caches: FakeCaches, fetchFn: AnswerShellDeps['fetchFn']): AnswerShellDeps {
  return { caches: caches.storage, fetchFn, cacheName: shellCacheName(BUILD_HASH) }
}

function documentRequest(): Request {
  return new Request(DOCUMENT_URL)
}

const CACHED_DOCUMENT = '<!doctype html>cached'
const NETWORK_DOCUMENT = '<!doctype html>network'

function cachesWithDocument(): FakeCaches {
  return fakeCaches({ [shellCacheName(BUILD_HASH)]: CACHED_DOCUMENT })
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('answerShellDocument', () => {
  it('answers with the network document when the network is quick', async () => {
    const deps = depsOf(cachesWithDocument(), () =>
      Promise.resolve(new Response(NETWORK_DOCUMENT, { status: OK })),
    )

    const response = await answerShellDocument(deps, documentRequest())

    expect(await response.text()).toBe(NETWORK_DOCUMENT)
  })

  it('answers with the cached document when the fetch fails', async () => {
    const deps = depsOf(cachesWithDocument(), () => Promise.reject(new TypeError('offline')))

    const response = await answerShellDocument(deps, documentRequest())

    expect(await response.text()).toBe(CACHED_DOCUMENT)
  })

  it('answers with the cached document when the server answers 503', async () => {
    const deps = depsOf(cachesWithDocument(), () =>
      Promise.resolve(new Response('down', { status: UNAVAILABLE })),
    )

    const response = await answerShellDocument(deps, documentRequest())

    expect(await response.text()).toBe(CACHED_DOCUMENT)
  })

  it('answers with the cached document when the network takes longer than 3 seconds', async () => {
    const deps = depsOf(cachesWithDocument(), () => new Promise<Response>(() => undefined))

    const pending = answerShellDocument(deps, documentRequest())
    await vi.advanceTimersByTimeAsync(SHELL_DOCUMENT_TIMEOUT_MS)
    const response = await pending

    expect(SHELL_DOCUMENT_TIMEOUT_MS).toBe(3000)
    expect(await response.text()).toBe(CACHED_DOCUMENT)
  })

  it('passes a 404 from the network through', async () => {
    const deps = depsOf(cachesWithDocument(), () =>
      Promise.resolve(new Response('missing', { status: NOT_FOUND })),
    )

    const response = await answerShellDocument(deps, documentRequest())

    expect(response.status).toBe(NOT_FOUND)
    expect(await response.text()).toBe('missing')
  })

  it('does not look in the cache of another build', async () => {
    const caches = fakeCaches({ [shellCacheName(OTHER_BUILD_HASH)]: 'older build' })
    const deps = depsOf(caches, () => Promise.reject(new TypeError('offline')))

    await expect(answerShellDocument(deps, documentRequest())).rejects.toThrow('offline')
  })

  it('fails as the network failed when the cache has no document', async () => {
    const deps = depsOf(fakeCaches({}), () => Promise.reject(new TypeError('offline')))

    await expect(answerShellDocument(deps, documentRequest())).rejects.toThrow('offline')
  })

  it('never writes to the cache', async () => {
    const caches = cachesWithDocument()
    const quick = depsOf(caches, () => Promise.resolve(new Response(NETWORK_DOCUMENT)))
    const failing = depsOf(caches, () => Promise.reject(new TypeError('offline')))

    await answerShellDocument(quick, documentRequest())
    await answerShellDocument(failing, documentRequest())

    expect(caches.puts).toEqual([])
  })
})
