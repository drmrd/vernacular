import { describe, expect, it } from 'vitest'
import { answerPrecachedFile } from './answer-shell-request'
import type { AnswerShellDeps } from './answer-shell-request'
import { shellCacheName, type ShellCacheLike, type ShellCacheStorageLike } from './shell-cache'

const BUILD_HASH = '0123456789abcdef'
const OTHER_BUILD_HASH = 'fedcba9876543210'
const SCRIPT_PATH = '/assets/main-ab12.js'
const OTHER_PATH = '/assets/other-cd34.js'
const SCRIPT_URL = `https://app.test${SCRIPT_PATH}`
const CACHED_SCRIPT = 'cached script'
const NETWORK_SCRIPT = 'network script'

/** Maps a cache name to its entries, keyed by path. */
type CacheContents = Record<string, Record<string, string>>

interface FakeCaches {
  readonly storage: ShellCacheStorageLike
  readonly puts: string[]
}

function fakeCaches(contents: CacheContents): FakeCaches {
  const puts: string[] = []
  const storage: ShellCacheStorageLike = {
    keys: () => Promise.resolve(Object.keys(contents)),
    delete: () => Promise.resolve(true),
    open: (cacheName): Promise<ShellCacheLike> => {
      const entries = contents[cacheName] ?? {}
      return Promise.resolve({
        match: (url) => {
          const body = entries[url]
          return Promise.resolve(body === undefined ? undefined : new Response(body))
        },
        put: (url) => {
          puts.push(url)
          return Promise.resolve()
        },
      })
    },
  }
  return { storage, puts }
}

interface FetchSpy {
  readonly fetchFn: AnswerShellDeps['fetchFn']
  readonly urls: string[]
}

function networkAnswering(body: string): FetchSpy {
  const urls: string[] = []
  const fetchFn: AnswerShellDeps['fetchFn'] = (request) => {
    urls.push(request.url)
    return Promise.resolve(new Response(body))
  }
  return { fetchFn, urls }
}

function depsOf(caches: FakeCaches, spy: FetchSpy): AnswerShellDeps {
  return { caches: caches.storage, fetchFn: spy.fetchFn, cacheName: shellCacheName(BUILD_HASH) }
}

describe('answerPrecachedFile', () => {
  it('answers from the cache of its build without a fetch', async () => {
    const caches = fakeCaches({ [shellCacheName(BUILD_HASH)]: { [SCRIPT_PATH]: CACHED_SCRIPT } })
    const spy = networkAnswering(NETWORK_SCRIPT)

    const response = await answerPrecachedFile(depsOf(caches, spy), new Request(SCRIPT_URL))

    expect(await response.text()).toBe(CACHED_SCRIPT)
    expect(spy.urls).toEqual([])
  })

  it('ignores the query when it looks a file up', async () => {
    const caches = fakeCaches({ [shellCacheName(BUILD_HASH)]: { [SCRIPT_PATH]: CACHED_SCRIPT } })
    const spy = networkAnswering(NETWORK_SCRIPT)

    const response = await answerPrecachedFile(
      depsOf(caches, spy),
      new Request(`${SCRIPT_URL}?v=2#top`),
    )

    expect(await response.text()).toBe(CACHED_SCRIPT)
    expect(spy.urls).toEqual([])
  })

  it('answers from the cache of another build when its own cache lacks the file', async () => {
    const caches = fakeCaches({
      [shellCacheName(BUILD_HASH)]: {},
      [shellCacheName(OTHER_BUILD_HASH)]: { [SCRIPT_PATH]: 'older build script' },
    })
    const spy = networkAnswering(NETWORK_SCRIPT)

    const response = await answerPrecachedFile(depsOf(caches, spy), new Request(SCRIPT_URL))

    expect(await response.text()).toBe('older build script')
    expect(spy.urls).toEqual([])
  })

  it('does not look in a cache that is not a shell cache', async () => {
    const foreignName = 'foreign-cache'
    const caches = fakeCaches({
      [shellCacheName(BUILD_HASH)]: {},
      [foreignName]: { [SCRIPT_PATH]: 'foreign script' },
    })
    const spy = networkAnswering(NETWORK_SCRIPT)

    const response = await answerPrecachedFile(depsOf(caches, spy), new Request(SCRIPT_URL))

    expect(await response.text()).toBe(NETWORK_SCRIPT)
    expect(spy.urls).toEqual([SCRIPT_URL])
  })

  it('goes to the network when no shell cache has the file', async () => {
    const caches = fakeCaches({ [shellCacheName(BUILD_HASH)]: { [OTHER_PATH]: 'other' } })
    const spy = networkAnswering(NETWORK_SCRIPT)

    const response = await answerPrecachedFile(depsOf(caches, spy), new Request(SCRIPT_URL))

    expect(await response.text()).toBe(NETWORK_SCRIPT)
    expect(spy.urls).toEqual([SCRIPT_URL])
  })

  it('never writes to the cache', async () => {
    const caches = fakeCaches({ [shellCacheName(BUILD_HASH)]: { [SCRIPT_PATH]: CACHED_SCRIPT } })
    const cached = depsOf(caches, networkAnswering(NETWORK_SCRIPT))
    const missing = depsOf(caches, networkAnswering(NETWORK_SCRIPT))

    await answerPrecachedFile(cached, new Request(SCRIPT_URL))
    await answerPrecachedFile(missing, new Request('https://app.test/assets/missing.js'))

    expect(caches.puts).toEqual([])
  })
})
