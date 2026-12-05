import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { precacheShell, type PrecacheShellDeps } from './precache-shell'
import type { PrecacheManifest } from './precache-manifest'
import { shellCacheName, type ShellCacheLike, type ShellCacheStorageLike } from './shell-cache'

const BUILD_HASH = '0123456789abcdef'
const OTHER_BUILD_HASH = 'fedcba9876543210'
const OK = 200
const NOT_FOUND = 404

interface ServedFile {
  readonly body: string
  readonly contentType: string
}

const SERVED = new Map<string, ServedFile>([
  ['/', { body: '<!doctype html>', contentType: 'text/html' }],
  ['/assets/main-1a2b3c.js', { body: 'console.log(1)', contentType: 'text/javascript' }],
  ['/favicon.svg', { body: '<svg/>', contentType: 'image/svg+xml' }],
])

function served(url: string): ServedFile {
  const file = SERVED.get(url)
  if (file === undefined) throw new Error(`not served: ${url}`)
  return file
}

function sha256Of(text: string): string {
  return createHash('sha256').update(text).digest('hex')
}

function manifestOf(urls: readonly string[]): PrecacheManifest {
  return {
    buildHash: BUILD_HASH,
    entries: urls.map((url) => ({ url, sha256: sha256Of(served(url).body) })),
  }
}

function responseFor(file: ServedFile, status = OK): Response {
  const headers = new Headers()
  headers.set('Content-Type', file.contentType)
  return new Response(file.body, { status, headers })
}

interface FakeCaches {
  readonly storage: ShellCacheStorageLike
  readonly stored: Map<string, Map<string, Response>>
  readonly deleted: string[]
}

function fakeCaches(): FakeCaches {
  const stored = new Map<string, Map<string, Response>>()
  const deleted: string[] = []
  const storage: ShellCacheStorageLike = {
    keys: () => Promise.resolve([...stored.keys()]),
    delete: (name) => {
      deleted.push(name)
      return Promise.resolve(stored.delete(name))
    },
    open: (name) => {
      const files = stored.get(name) ?? new Map<string, Response>()
      stored.set(name, files)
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
  return { storage, stored, deleted }
}

interface Harness {
  readonly deps: PrecacheShellDeps
  readonly caches: FakeCaches
  readonly fetchModes: Map<string, RequestCache>
}

function harness(answer: (url: string) => Promise<Response> | Response): Harness {
  const caches = fakeCaches()
  const fetchModes = new Map<string, RequestCache>()
  const deps: PrecacheShellDeps = {
    caches: caches.storage,
    fetchFn: (url, init) => {
      fetchModes.set(url, init.cache)
      return Promise.resolve(answer(url))
    },
    sha256Hex: (bytes) =>
      Promise.resolve(createHash('sha256').update(new Uint8Array(bytes)).digest('hex')),
  }
  return { deps, caches, fetchModes }
}

function servingEverything(): Harness {
  return harness((url) => responseFor(served(url)))
}

const ALL_URLS = ['/', '/assets/main-1a2b3c.js', '/favicon.svg']

describe('precacheShell', () => {
  it('stores every listed file in the cache of its build', async () => {
    const { deps, caches } = servingEverything()

    await precacheShell(deps, manifestOf(ALL_URLS))

    const files = caches.stored.get(shellCacheName(BUILD_HASH))
    expect([...(files?.keys() ?? [])].sort()).toEqual([...ALL_URLS].sort())
    expect(await files?.get('/assets/main-1a2b3c.js')?.text()).toBe('console.log(1)')
  })

  it('asks the server again for the document and lets the browser cache supply hashed assets', async () => {
    const { deps, fetchModes } = servingEverything()

    await precacheShell(deps, manifestOf(ALL_URLS))

    expect([...fetchModes]).toEqual([
      ['/', 'no-cache'],
      ['/assets/main-1a2b3c.js', 'default'],
      ['/favicon.svg', 'no-cache'],
    ])
  })

  it('keeps the content type of each stored file', async () => {
    const { deps, caches } = servingEverything()

    await precacheShell(deps, manifestOf(ALL_URLS))

    const files = caches.stored.get(shellCacheName(BUILD_HASH))
    expect(files?.get('/')?.headers.get('Content-Type')).toBe('text/html')
    expect(files?.get('/favicon.svg')?.headers.get('Content-Type')).toBe('image/svg+xml')
  })

  it('rejects and deletes the cache when a file answers with an error status', async () => {
    const { deps, caches } = harness((url) =>
      responseFor(served(url), url === '/favicon.svg' ? NOT_FOUND : OK),
    )

    await expect(precacheShell(deps, manifestOf(ALL_URLS))).rejects.toThrow('/favicon.svg')

    expect(caches.deleted).toContain(shellCacheName(BUILD_HASH))
    expect(caches.stored.has(shellCacheName(BUILD_HASH))).toBe(false)
  })

  it('rejects and deletes the cache when a fetch fails', async () => {
    const { deps, caches } = harness((url) =>
      url === '/assets/main-1a2b3c.js'
        ? Promise.reject(new TypeError('network down'))
        : responseFor(served(url)),
    )

    await expect(precacheShell(deps, manifestOf(ALL_URLS))).rejects.toThrow(
      '/assets/main-1a2b3c.js',
    )

    expect(caches.stored.has(shellCacheName(BUILD_HASH))).toBe(false)
  })

  it('rejects and deletes the cache when the bytes do not match the listed hash', async () => {
    const { deps, caches } = servingEverything()
    const manifest = manifestOf(ALL_URLS)
    const tampered: PrecacheManifest = {
      ...manifest,
      entries: manifest.entries.map((entry) =>
        entry.url === '/' ? { ...entry, sha256: 'f'.repeat(64) } : entry,
      ),
    }

    await expect(precacheShell(deps, tampered)).rejects.toThrow('/')

    expect(caches.stored.has(shellCacheName(BUILD_HASH))).toBe(false)
  })

  it('leaves the cache of another build alone when it fails', async () => {
    const { deps, caches } = harness(() => responseFor(served('/'), NOT_FOUND))
    const otherName = shellCacheName(OTHER_BUILD_HASH)
    const other = await caches.storage.open(otherName)
    await other.put('/', responseFor(served('/')))

    await expect(precacheShell(deps, manifestOf(ALL_URLS))).rejects.toThrow()

    expect(caches.deleted).not.toContain(otherName)
    expect(await (await caches.storage.open(otherName)).match('/')).toBeDefined()
  })
})
