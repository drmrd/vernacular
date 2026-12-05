export interface PrecacheEntry {
  readonly url: string
  readonly sha256: string
}

export interface PrecacheManifest {
  readonly buildHash: string
  readonly entries: readonly PrecacheEntry[]
}

type Unchecked<T> = Partial<Record<keyof T, unknown>>

const BUILD_HASH_PATTERN = /^[0-9a-f]{16}$/
const SHA256_PATTERN = /^[0-9a-f]{64}$/

function isPrecacheEntry(value: unknown): value is PrecacheEntry {
  const entry = value as Unchecked<PrecacheEntry> | null
  return (
    typeof entry?.url === 'string' &&
    entry.url.startsWith('/') &&
    typeof entry.sha256 === 'string' &&
    SHA256_PATTERN.test(entry.sha256)
  )
}

/**
 * Reads the precache list the build step stamped into the worker. Returns null for text
 * that is not a list of the shared shape, which includes the unstamped placeholder.
 */
export function readPrecacheManifest(text: string): PrecacheManifest | null {
  let parsed: Unchecked<PrecacheManifest> | null
  try {
    parsed = JSON.parse(text) as typeof parsed
  } catch {
    return null
  }
  const { buildHash, entries } = parsed ?? {}
  if (
    typeof buildHash === 'string' &&
    BUILD_HASH_PATTERN.test(buildHash) &&
    Array.isArray(entries) &&
    entries.every(isPrecacheEntry)
  ) {
    return { buildHash, entries }
  }
  return null
}
