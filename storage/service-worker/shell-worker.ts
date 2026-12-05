import { answerPrecachedFile, answerShellDocument } from './answer-shell-request'
import { precacheShell } from './precache-shell'
import { readPrecacheManifest, type PrecacheManifest } from './precache-manifest'
import { purgeStaleShellCaches, shellCacheName, type ShellCacheStorageLike } from './shell-cache'
import { classifyShellRequest } from './shell-request'

export interface ExtendableEventLike {
  waitUntil(promise: Promise<unknown>): void
}

export interface FetchEventLike {
  readonly request: Request
  respondWith(response: Promise<Response>): void
}

export interface ShellWorkerScope {
  addEventListener(
    type: 'install' | 'activate',
    listener: (event: ExtendableEventLike) => void,
  ): void
  addEventListener(type: 'fetch', listener: (event: FetchEventLike) => void): void
  readonly location: { readonly origin: string }
  readonly caches: ShellCacheStorageLike
  readonly clients: { claim(): Promise<void> }
  readonly crypto: {
    readonly subtle: { digest(algorithm: string, data: ArrayBuffer): Promise<ArrayBuffer> }
  }
  fetch(input: Request | string, init?: RequestInit): Promise<Response>
}

const HEX_RADIX = 16
const HEX_DIGITS_PER_BYTE = 2

type SubtleDigest = ShellWorkerScope['crypto']['subtle']

async function sha256Hex(subtle: SubtleDigest, bytes: ArrayBuffer): Promise<string> {
  const digest = await subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(HEX_RADIX).padStart(HEX_DIGITS_PER_BYTE, '0'),
  ).join('')
}

function answerFetch(
  scope: ShellWorkerScope,
  manifest: PrecacheManifest,
  event: FetchEventLike,
): void {
  const { request } = event
  const requestClass = classifyShellRequest(request, {
    origin: scope.location.origin,
    manifest,
  })
  if (requestClass === 'not-handled') {
    return
  }
  const deps = {
    caches: scope.caches,
    fetchFn: (forwarded: Request) => scope.fetch(forwarded),
    cacheName: shellCacheName(manifest.buildHash),
  }
  event.respondWith(
    requestClass === 'document'
      ? answerShellDocument(deps, request)
      : answerPrecachedFile(deps, request),
  )
}

/** Connects install, activate, and fetch to the shell modules; an unreadable list adds nothing. */
export function startShellWorker(scope: ShellWorkerScope, manifestText: string): void {
  const manifest = readPrecacheManifest(manifestText)
  if (manifest === null) {
    return
  }
  scope.addEventListener('install', (event) => {
    event.waitUntil(
      precacheShell(
        {
          caches: scope.caches,
          fetchFn: (url, init) => scope.fetch(url, init),
          sha256Hex: (bytes) => sha256Hex(scope.crypto.subtle, bytes),
        },
        manifest,
      ),
    )
  })
  scope.addEventListener('activate', (event) => {
    event.waitUntil(
      purgeStaleShellCaches(scope.caches, shellCacheName(manifest.buildHash)).then(() =>
        scope.clients.claim(),
      ),
    )
  })
  scope.addEventListener('fetch', (event) => answerFetch(scope, manifest, event))
}
