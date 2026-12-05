/**
 * Prefix shared by every version of the application-shell cache. Cleanup uses it
 * to recognize caches this app owns without disturbing caches from other origins
 * or tools.
 */
export const SHELL_CACHE_PREFIX = 'vernacular-shell-'

/** The cache name for a given build hash. */
export function shellCacheName(buildHash: string): string {
  return `${SHELL_CACHE_PREFIX}${buildHash}`
}

/** The shell caches that are not the current one and so should be purged on activate. */
export function staleShellCacheNames(existingNames: readonly string[], current: string): string[] {
  return existingNames.filter((name) => name.startsWith(SHELL_CACHE_PREFIX) && name !== current)
}

/** The narrow slice of the CacheStorage API the cleanup needs. */
export interface CacheStorageLike {
  keys(): Promise<string[]>
  delete(cacheName: string): Promise<boolean>
}

/** Delete every stale shell cache. Returns the names that were purged. */
export async function purgeStaleShellCaches(
  caches: CacheStorageLike,
  current: string,
): Promise<string[]> {
  const stale = staleShellCacheNames(await caches.keys(), current)
  await Promise.all(stale.map((name) => caches.delete(name)))
  return stale
}

/** The narrow slice of one Cache the install needs. */
export interface ShellCacheLike {
  match(url: string): Promise<Response | undefined>
  put(url: string, response: Response): Promise<void>
}

/** The narrow slice of CacheStorage the install needs: cleanup plus opening a cache. */
export interface ShellCacheStorageLike extends CacheStorageLike {
  open(cacheName: string): Promise<ShellCacheLike>
}
