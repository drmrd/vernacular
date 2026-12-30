import { describe, expect, it } from 'vitest'
import { shellCacheName } from './shell-cache'
import { startShellWorker } from './shell-worker'
import {
  ALL_PATHS,
  BUILD_HASH,
  dispatchFetch,
  fakeCaches,
  FOREIGN_CACHE,
  harness,
  lifecycleWork,
  MANIFEST,
  MANIFEST_TEXT,
  OTHER_BUILD_HASH,
  SCRIPT_PATH,
  SERVED,
  sha256Of,
} from './shell-worker-test-support'

describe('startShellWorker', () => {
  it('adds no listener when the list was never stamped', () => {
    const { scope, listeners } = harness()

    startShellWorker(scope, '__VERNACULAR_PRECACHE_MANIFEST__')

    expect(Object.keys(listeners)).toEqual([])
  })

  it('fills the cache of its build during install', async () => {
    const { scope, listeners, caches } = harness()
    startShellWorker(scope, MANIFEST_TEXT)

    await lifecycleWork(listeners.install)

    const files = caches.contents.get(shellCacheName(BUILD_HASH))
    expect([...(files?.keys() ?? [])].sort()).toEqual([...ALL_PATHS].sort())
  })

  it('fails the install when a file cannot be stored', async () => {
    const { scope, listeners } = harness()
    const missing = JSON.stringify({
      ...MANIFEST,
      entries: [...MANIFEST.entries, { url: '/gone.js', sha256: sha256Of('gone') }],
    })
    startShellWorker(scope, missing)

    await expect(lifecycleWork(listeners.install)).rejects.toThrow('/gone.js')
  })

  it('deletes the caches of other builds and claims open pages during activate', async () => {
    const caches = fakeCaches({
      [shellCacheName(BUILD_HASH)]: ['/'],
      [shellCacheName(OTHER_BUILD_HASH)]: ['/'],
      [FOREIGN_CACHE]: ['/'],
    })
    const { scope, listeners, claims } = harness(caches)
    startShellWorker(scope, MANIFEST_TEXT)

    await lifecycleWork(listeners.activate)

    expect([...caches.contents.keys()].sort()).toEqual(
      [shellCacheName(BUILD_HASH), FOREIGN_CACHE].sort(),
    )
    expect(claims).toHaveLength(1)
  })

  it('answers a navigation to the root', async () => {
    const caches = fakeCaches({ [shellCacheName(BUILD_HASH)]: ['/'] })
    const { scope, listeners } = harness(caches)
    startShellWorker(scope, MANIFEST_TEXT)

    const { response } = dispatchFetch(listeners.fetch, '/', 'navigate')

    expect(await (await response)?.text()).toBe(SERVED.get('/'))
  })

  it('answers a request for a listed file', async () => {
    const caches = fakeCaches({ [shellCacheName(BUILD_HASH)]: [SCRIPT_PATH] })
    const { scope, listeners } = harness(caches)
    startShellWorker(scope, MANIFEST_TEXT)

    const { response } = dispatchFetch(listeners.fetch, SCRIPT_PATH, 'no-cors')

    expect(await (await response)?.text()).toBe(`cached ${SCRIPT_PATH}`)
  })

  it('leaves a request it does not handle to the browser', () => {
    const { scope, listeners } = harness()
    startShellWorker(scope, MANIFEST_TEXT)

    const { response } = dispatchFetch(listeners.fetch, '/not-listed.png', 'no-cors')

    expect(response).toBeUndefined()
  })

  it('hashes with the SHA-256 of the scope', async () => {
    const { scope, listeners, digestAlgorithms } = harness()
    startShellWorker(scope, MANIFEST_TEXT)

    await lifecycleWork(listeners.install)

    expect(digestAlgorithms).toEqual(ALL_PATHS.map(() => 'SHA-256'))
  })
})
