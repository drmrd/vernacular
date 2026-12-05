import { describe, expect, it } from 'vitest'
import {
  SHELL_CACHE_PREFIX,
  shellCacheName,
  staleShellCacheNames,
  purgeStaleShellCaches,
  type CacheStorageLike,
} from './shell-cache'

const CURRENT_HASH = '0123456789abcdef'
const PREVIOUS_HASH = 'fedcba9876543210'

function cacheStorageHolding(names: string[]): { host: CacheStorageLike; deleted: string[] } {
  const deleted: string[] = []
  const host: CacheStorageLike = {
    keys: () => Promise.resolve(names),
    delete: (name) => {
      deleted.push(name)
      return Promise.resolve(true)
    },
  }
  return { host, deleted }
}

describe('shellCacheName', () => {
  it('names the cache by the build hash under the shell prefix', () => {
    expect(shellCacheName(CURRENT_HASH)).toBe('vernacular-shell-0123456789abcdef')
    expect(shellCacheName(CURRENT_HASH).startsWith(SHELL_CACHE_PREFIX)).toBe(true)
  })
})

describe('staleShellCacheNames', () => {
  it('selects shell caches other than the current one and ignores foreign caches', () => {
    const current = shellCacheName(CURRENT_HASH)
    const previous = shellCacheName(PREVIOUS_HASH)
    const existing = [previous, current, 'foreign-cache', 'some-other-cache']

    expect(staleShellCacheNames(existing, current)).toEqual([previous])
  })
})

describe('purgeStaleShellCaches', () => {
  it('deletes every stale shell cache and returns their names', async () => {
    const current = shellCacheName(CURRENT_HASH)
    const previous = shellCacheName(PREVIOUS_HASH)
    const { host, deleted } = cacheStorageHolding([previous, current, 'unrelated-cache'])

    const purged = await purgeStaleShellCaches(host, current)

    expect(purged).toEqual([previous])
    expect(deleted).toEqual([previous])
  })

  it('deletes a shell cache named by the old numbered scheme', async () => {
    const current = shellCacheName(CURRENT_HASH)
    const { host, deleted } = cacheStorageHolding([`${SHELL_CACHE_PREFIX}v1`, current])

    const purged = await purgeStaleShellCaches(host, current)

    expect(purged).toEqual(['vernacular-shell-v1'])
    expect(deleted).toEqual(['vernacular-shell-v1'])
  })
})
