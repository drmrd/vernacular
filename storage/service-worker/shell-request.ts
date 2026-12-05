import type { PrecacheManifest } from './precache-manifest'

export type ShellRequestClass = 'document' | 'precached' | 'not-handled'

export interface ShellRequestFacts {
  readonly method: string
  readonly mode: string
  readonly url: string
}

export interface ShellRequestContext {
  readonly origin: string
  readonly manifest: PrecacheManifest
}

const DOCUMENT_PATHS: readonly string[] = ['/', '/index.html']

/** The path of an absolute address, without query or fragment. */
export function precachePath(url: string): string {
  return new URL(url).pathname
}

/** Sorts a request into the class that decides how the worker answers it. */
export function classifyShellRequest(
  request: ShellRequestFacts,
  context: ShellRequestContext,
): ShellRequestClass {
  if (request.method !== 'GET' || new URL(request.url).origin !== context.origin) {
    return 'not-handled'
  }
  const path = precachePath(request.url)
  if (request.mode === 'navigate' && DOCUMENT_PATHS.includes(path)) {
    return 'document'
  }
  if (path !== '/' && context.manifest.entries.some((entry) => entry.url === path)) {
    return 'precached'
  }
  return 'not-handled'
}
