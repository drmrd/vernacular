import type { PrecacheManifest } from './precache-manifest'

export type ShellRequestClass = 'document' | 'precached' | 'other-build' | 'not-handled'

export interface ShellRequestFacts {
  readonly method: string
  readonly mode: string
  readonly url: string
}

export interface ShellRequestContext {
  readonly origin: string
  readonly manifest: PrecacheManifest
}

/** The path of the shell document; the classifier and the cache key must agree on it. */
export const SHELL_DOCUMENT_PATH = '/'
const DOCUMENT_PATHS: readonly string[] = [SHELL_DOCUMENT_PATH, '/index.html']

/** The folders whose file names change with their content or version, so a copy from any build's cache is never stale. */
const VERSIONED_FOLDERS: readonly string[] = ['/assets/', '/packs/']

/** The path of an absolute address (`new URL` throws on a relative one), without query or fragment. */
export function precachePath(url: string): string {
  return new URL(url).pathname
}

function isPrecachedFile(path: string, manifest: PrecacheManifest): boolean {
  return path !== SHELL_DOCUMENT_PATH && manifest.entries.some((entry) => entry.url === path)
}

function isInVersionedFolder(path: string): boolean {
  return VERSIONED_FOLDERS.some((folder) => path.startsWith(folder))
}

export function classifyShellRequest(
  request: ShellRequestFacts,
  context: ShellRequestContext,
): ShellRequestClass {
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== context.origin) {
    return 'not-handled'
  }
  if (request.mode === 'navigate' && DOCUMENT_PATHS.includes(url.pathname)) {
    return 'document'
  }
  if (isPrecachedFile(url.pathname, context.manifest)) {
    return 'precached'
  }
  if (request.mode !== 'navigate' && isInVersionedFolder(url.pathname)) {
    return 'other-build'
  }
  return 'not-handled'
}
