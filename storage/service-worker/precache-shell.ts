import type { PrecacheEntry, PrecacheManifest } from './precache-manifest'
import { shellCacheName, type ShellCacheLike, type ShellCacheStorageLike } from './shell-cache'

export interface PrecacheShellDeps {
  readonly caches: ShellCacheStorageLike
  readonly fetchFn: (url: string, init: { cache: RequestCache }) => Promise<Response>
  readonly sha256Hex: (bytes: ArrayBuffer) => Promise<string>
}

const HASHED_ASSET_PREFIX = '/assets/'
const OK_STATUS = 200

async function storeEntry(
  deps: PrecacheShellDeps,
  cache: ShellCacheLike,
  entry: PrecacheEntry,
): Promise<void> {
  const cacheMode = entry.url.startsWith(HASHED_ASSET_PREFIX) ? 'default' : 'no-cache'
  const response = await deps.fetchFn(entry.url, { cache: cacheMode }).catch((cause: unknown) => {
    throw new Error(`Precache of ${entry.url} could not be fetched`, { cause })
  })
  if (response.status !== OK_STATUS) {
    throw new Error(`Precache of ${entry.url} answered status ${response.status}`)
  }
  const bytes = await response.arrayBuffer()
  if ((await deps.sha256Hex(bytes)) !== entry.sha256) {
    throw new Error(`Precache of ${entry.url} does not match its listed hash`)
  }
  const headers = new Headers()
  const contentType = response.headers.get('Content-Type')
  if (contentType !== null) {
    headers.set('Content-Type', contentType)
  }
  await cache.put(entry.url, new Response(bytes, { headers }))
}

/** Fills the cache of one build with every listed file, or leaves no cache of that build. */
export async function precacheShell(
  deps: PrecacheShellDeps,
  manifest: PrecacheManifest,
): Promise<void> {
  const cacheName = shellCacheName(manifest.buildHash)
  const cache = await deps.caches.open(cacheName)
  try {
    await Promise.all(manifest.entries.map((entry) => storeEntry(deps, cache, entry)))
  } catch (error) {
    await deps.caches.delete(cacheName)
    throw error
  }
}
