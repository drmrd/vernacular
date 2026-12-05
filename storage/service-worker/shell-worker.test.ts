import { createHash, webcrypto } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import type { PrecacheManifest } from './precache-manifest'
import { shellCacheName, type ShellCacheLike, type ShellCacheStorageLike } from './shell-cache'
import {
  startShellWorker,
  type ExtendableEventLike,
  type FetchEventLike,
  type ShellWorkerScope,
} from './shell-worker'

const ORIGIN = 'https://app.test'
const BUILD_HASH = '0123456789abcdef'
const OTHER_BUILD_HASH = 'fedcba9876543210'
const OK = 200
const NOT_FOUND = 404
const SCRIPT_PATH = '/assets/main-1a2b3c.js'
const FOREIGN_CACHE = 'foreign-cache'

const SERVED = new Map<string, string>([
  ['/', '<!doctype html>'],
  [SCRIPT_PATH, 'console.log(1)'],
  ['/favicon.svg', '<svg/>'],
])
const ALL_PATHS = [...SERVED.keys()]

function sha256Of(text: string): string {
  return createHash('sha256').update(text).digest('hex')
}

const MANIFEST: PrecacheManifest = {
  buildHash: BUILD_HASH,
  entries: ALL_PATHS.map((url) => ({ url, sha256: sha256Of(SERVED.get(url) ?? '') })),
}
const MANIFEST_TEXT = JSON.stringify(MANIFEST)

type CacheContents = Map<string, Map<string, Response>>

interface FakeCaches {
  readonly storage: ShellCacheStorageLike
  readonly contents: CacheContents
}

function fakeCaches(initial: Record<string, readonly string[]> = {}): FakeCaches {
  const contents: CacheContents = new Map()
  for (const [name, paths] of Object.entries(initial)) {
    contents.set(name, new Map(paths.map((path) => [path, new Response(`cached ${path}`)])))
  }
  const storage: ShellCacheStorageLike = {
    keys: () => Promise.resolve([...contents.keys()]),
    delete: (name) => Promise.resolve(contents.delete(name)),
    open: (name) => {
      const files = contents.get(name) ?? new Map<string, Response>()
      contents.set(name, files)
      const cache: ShellCacheLike = {
        match: (url) => Promise.resolve(files.get(url)),
        put: (url, response) => {
          files.set(url, response)
          return Promise.resolve()
        },
      }
      return Promise.resolve(cache)
    },
  }
  return { storage, contents }
}

interface Listeners {
  install?: (event: ExtendableEventLike) => void
  activate?: (event: ExtendableEventLike) => void
  fetch?: (event: FetchEventLike) => void
}

interface Harness {
  readonly scope: ShellWorkerScope
  readonly listeners: Listeners
  readonly caches: FakeCaches
  readonly digestAlgorithms: string[]
  readonly claims: number[]
}

function networkAnswer(request: Request | string): Response {
  const url = typeof request === 'string' ? request : request.url
  const body = SERVED.get(new URL(url, ORIGIN).pathname)
  return body === undefined
    ? new Response('missing', { status: NOT_FOUND })
    : new Response(body, { status: OK })
}

function harness(caches: FakeCaches = fakeCaches()): Harness {
  const listeners: Listeners = {}
  const digestAlgorithms: string[] = []
  const claims: number[] = []
  const scope: ShellWorkerScope = {
    addEventListener: ((type: 'install' | 'activate' | 'fetch', listener: never) => {
      listeners[type] = listener
    }) as ShellWorkerScope['addEventListener'],
    location: { origin: ORIGIN },
    caches: caches.storage,
    clients: {
      claim: () => {
        claims.push(claims.length)
        return Promise.resolve()
      },
    },
    crypto: {
      subtle: {
        digest: (algorithm, data) => {
          digestAlgorithms.push(algorithm)
          return webcrypto.subtle.digest(algorithm, data)
        },
      },
    },
    fetch: (input) => Promise.resolve(networkAnswer(input)),
  }
  return { scope, listeners, caches, digestAlgorithms, claims }
}

/** Run a lifecycle listener and return the promise it handed to `waitUntil`. */
function lifecycleWork(
  listener: ((event: ExtendableEventLike) => void) | undefined,
): Promise<unknown> {
  let work: Promise<unknown> | undefined
  listener?.({
    waitUntil: (promise) => {
      work = promise
    },
  })
  return work ?? Promise.reject(new Error('the listener never called waitUntil'))
}

interface FetchOutcome {
  readonly response: Promise<Response> | undefined
}

/** Dispatch a fetch event; `navigate` mode cannot be built from a Node `Request`, so fake it. */
function dispatchFetch(listener: Listeners['fetch'], path: string, mode: string): FetchOutcome {
  let response: Promise<Response> | undefined
  const request = { method: 'GET', mode, url: `${ORIGIN}${path}` } as Request
  listener?.({
    request,
    respondWith: (promise) => {
      response = promise
    },
  })
  return { response }
}

describe('startShellWorker', () => {
  it('adds no listener when the list was never stamped', () => {
    const { scope, listeners } = harness()

    startShellWorker(scope, '__VERNACULAR_PRECACHE_MANIFEST__')

    expect(Object.keys(listeners)).toEqual([])
  })

  it('fills the cache of its build during install', async () => {
    const { scope, listeners, caches } = harness()
    startShellWorker(scope, MANIFEST_TEXT)

    await lifecycleWork(listeners.install)

    const files = caches.contents.get(shellCacheName(BUILD_HASH))
    expect([...(files?.keys() ?? [])].sort()).toEqual([...ALL_PATHS].sort())
  })

  it('fails the install when a file cannot be stored', async () => {
    const { scope, listeners } = harness()
    const missing = JSON.stringify({
      ...MANIFEST,
      entries: [...MANIFEST.entries, { url: '/gone.js', sha256: sha256Of('gone') }],
    })
    startShellWorker(scope, missing)

    await expect(lifecycleWork(listeners.install)).rejects.toThrow('/gone.js')
  })

  it('deletes the caches of other builds and claims open pages during activate', async () => {
    const caches = fakeCaches({
      [shellCacheName(BUILD_HASH)]: ['/'],
      [shellCacheName(OTHER_BUILD_HASH)]: ['/'],
      [FOREIGN_CACHE]: ['/'],
    })
    const { scope, listeners, claims } = harness(caches)
    startShellWorker(scope, MANIFEST_TEXT)

    await lifecycleWork(listeners.activate)

    expect([...caches.contents.keys()].sort()).toEqual(
      [shellCacheName(BUILD_HASH), FOREIGN_CACHE].sort(),
    )
    expect(claims).toHaveLength(1)
  })

  it('answers a navigation to the root', async () => {
    const caches = fakeCaches({ [shellCacheName(BUILD_HASH)]: ['/'] })
    const { scope, listeners } = harness(caches)
    startShellWorker(scope, MANIFEST_TEXT)

    const { response } = dispatchFetch(listeners.fetch, '/', 'navigate')

    expect(await (await response)?.text()).toBe(SERVED.get('/'))
  })

  it('answers a request for a listed file', async () => {
    const caches = fakeCaches({ [shellCacheName(BUILD_HASH)]: [SCRIPT_PATH] })
    const { scope, listeners } = harness(caches)
    startShellWorker(scope, MANIFEST_TEXT)

    const { response } = dispatchFetch(listeners.fetch, SCRIPT_PATH, 'no-cors')

    expect(await (await response)?.text()).toBe(`cached ${SCRIPT_PATH}`)
  })

  it('leaves a request it does not handle to the browser', () => {
    const { scope, listeners } = harness()
    startShellWorker(scope, MANIFEST_TEXT)

    const { response } = dispatchFetch(listeners.fetch, '/not-listed.png', 'no-cors')

    expect(response).toBeUndefined()
  })

  it('hashes with the SHA-256 of the scope', async () => {
    const { scope, listeners, digestAlgorithms } = harness()
    startShellWorker(scope, MANIFEST_TEXT)

    await lifecycleWork(listeners.install)

    expect(digestAlgorithms).toEqual(ALL_PATHS.map(() => 'SHA-256'))
  })
})
