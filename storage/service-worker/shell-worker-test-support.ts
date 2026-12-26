import { createHash, webcrypto } from 'node:crypto'
import type { PrecacheManifest } from './precache-manifest'
import type { ShellCacheLike, ShellCacheStorageLike } from './shell-cache'
import type { ExtendableEventLike, FetchEventLike, ShellWorkerScope } from './shell-worker'

export const ORIGIN = 'https://app.test'
export const BUILD_HASH = '0123456789abcdef'
export const OTHER_BUILD_HASH = 'fedcba9876543210'
export const OK = 200
export const NOT_FOUND = 404
export const SCRIPT_PATH = '/assets/main-1a2b3c.js'
export const FOREIGN_CACHE = 'foreign-cache'

export const SERVED = new Map<string, string>([
  ['/', '<!doctype html>'],
  [SCRIPT_PATH, 'console.log(1)'],
  ['/favicon.svg', '<svg/>'],
])
export const ALL_PATHS = [...SERVED.keys()]

export function sha256Of(text: string): string {
  return createHash('sha256').update(text).digest('hex')
}

export const MANIFEST: PrecacheManifest = {
  buildHash: BUILD_HASH,
  entries: ALL_PATHS.map((url) => ({ url, sha256: sha256Of(SERVED.get(url) ?? '') })),
}
export const MANIFEST_TEXT = JSON.stringify(MANIFEST)

type CacheContents = Map<string, Map<string, Response>>

interface FakeCaches {
  readonly storage: ShellCacheStorageLike
  readonly contents: CacheContents
  /** The address of each file written to any cache, the seeded ones excluded. */
  readonly puts: string[]
}

export function fakeCaches(initial: Record<string, readonly string[]> = {}): FakeCaches {
  const contents: CacheContents = new Map()
  const puts: string[] = []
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
          puts.push(url)
          files.set(url, response)
          return Promise.resolve()
        },
      }
      return Promise.resolve(cache)
    },
  }
  return { storage, contents, puts }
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

export function harness(
  caches: FakeCaches = fakeCaches(),
  network: ShellWorkerScope['fetch'] = (input) => Promise.resolve(networkAnswer(input)),
): Harness {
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
    fetch: network,
  }
  return { scope, listeners, caches, digestAlgorithms, claims }
}

/** Run a lifecycle listener and return the promise it handed to `waitUntil`. */
export function lifecycleWork(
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
export function dispatchFetch(
  listener: Listeners['fetch'],
  path: string,
  mode: string,
): FetchOutcome {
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
