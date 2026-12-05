import type { PrecacheEntry, PrecacheManifest } from './precache-manifest'
import { shellCacheName, type ShellCacheLike, type ShellCacheStorageLike } from './shell-cache'

export interface PrecacheShellDeps {
  readonly caches: ShellCacheStorageLike
  readonly fetchFn: (url: string, init: { cache: RequestCache }) => Promise<Response>
  readonly sha256Hex: (bytes: ArrayBuffer) => Promise<string>
}

const HASHED_ASSET_PREFIX = '/assets/'
const OK_STATUS = 200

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
    await deps.caches.delete(cacheName).catch(() => false)
    throw error
  }
}

async function storeEntry(
  deps: PrecacheShellDeps,
  cache: ShellCacheLike,
  entry: PrecacheEntry,
): Promise<void> {
  const response = await deps
    .fetchFn(entry.url, { cache: cacheModeFor(entry.url) })
    .catch(rejectNamingTheAddress(entry.url, 'could not be fetched'))
  if (response.status !== OK_STATUS) {
    throw new Error(`Precache of ${entry.url} answered status ${response.status}`)
  }
  const bytes = await verifiedBytes(deps, entry, response)
  await cache
    .put(entry.url, new Response(bytes, { headers: contentTypeHeaders(response) }))
    .catch(rejectNamingTheAddress(entry.url, 'could not be stored'))
}

function cacheModeFor(url: string): RequestCache {
  return url.startsWith(HASHED_ASSET_PREFIX) ? 'default' : 'no-cache'
}

async function verifiedBytes(
  deps: PrecacheShellDeps,
  entry: PrecacheEntry,
  response: Response,
): Promise<ArrayBuffer> {
  const bytes = await response
    .arrayBuffer()
    .catch(rejectNamingTheAddress(entry.url, 'could not be read'))
  const hash = await deps
    .sha256Hex(bytes)
    .catch(rejectNamingTheAddress(entry.url, 'could not be hashed'))
  if (hash !== entry.sha256) {
    throw new Error(`Precache of ${entry.url} does not match its listed hash`)
  }
  return bytes
}

function contentTypeHeaders(response: Response): Headers {
  const headers = new Headers()
  const contentType = response.headers.get('Content-Type')
  if (contentType !== null) {
    headers.set('Content-Type', contentType)
  }
  return headers
}

function rejectNamingTheAddress(url: string, outcome: string): (cause: unknown) => never {
  return (cause) => {
    throw new Error(`Precache of ${url} ${outcome}`, { cause })
  }
}
