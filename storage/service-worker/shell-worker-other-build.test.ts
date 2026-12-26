import { describe, expect, it } from 'vitest'
import { shellCacheName } from './shell-cache'
import { startShellWorker, type ShellWorkerScope } from './shell-worker'
import {
  ALL_PATHS,
  BUILD_HASH,
  dispatchFetch,
  fakeCaches,
  harness,
  MANIFEST_TEXT,
  NOT_FOUND,
  OK,
  OTHER_BUILD_HASH,
} from './shell-worker-test-support'

/** Files of the waiting build, under names the list of the running build does not hold. */
const WAITING_CHUNK = '/assets/scene-B.js'
const WAITING_MODEL = '/packs/p-2.0.0/assets/ab.glb'
const UNCACHED_PATH = '/assets/nowhere-9z8y7x.js'
const OFFLINE_MESSAGE = 'Failed to fetch'

const offline: ShellWorkerScope['fetch'] = () => Promise.reject(new TypeError(OFFLINE_MESSAGE))

function recordingNetwork(answer: Response) {
  const requested: string[] = []
  const network: ShellWorkerScope['fetch'] = (input) => {
    requested.push(typeof input === 'string' ? input : input.url)
    return Promise.resolve(answer)
  }
  return { network, requested }
}

/** The running build's worker, beside the cache that the waiting build has filled. */
function runningWorker(network: ShellWorkerScope['fetch']) {
  const caches = fakeCaches({
    [shellCacheName(BUILD_HASH)]: ALL_PATHS,
    [shellCacheName(OTHER_BUILD_HASH)]: [WAITING_CHUNK, WAITING_MODEL],
  })
  const worker = harness(caches, network)
  startShellWorker(worker.scope, MANIFEST_TEXT)
  const ask = (path: string) => dispatchFetch(worker.listeners.fetch, path, 'cors').response
  return { ask, puts: caches.puts }
}

describe('startShellWorker, asked for a file of another build', () => {
  it.each([WAITING_CHUNK, WAITING_MODEL])(
    'answers %s offline from the cache of the waiting build',
    async (path) => {
      const { ask } = runningWorker(offline)

      const answer = await ask(path)

      expect(await answer?.text()).toBe(`cached ${path}`)
    },
  )

  it('answers from the cache of the waiting build also with the network up', async () => {
    const { network, requested } = recordingNetwork(new Response('from the network'))
    const { ask } = runningWorker(network)

    const answer = await ask(WAITING_CHUNK)

    expect(await answer?.text()).toBe(`cached ${WAITING_CHUNK}`)
    expect(requested).toEqual([])
  })

  it.each([OK, NOT_FOUND])(
    'asks the network once for a file that no cache has and hands back its %i answer',
    async (status) => {
      const fromNetwork = new Response('from the network', { status })
      const { network, requested } = recordingNetwork(fromNetwork)
      const { ask } = runningWorker(network)

      const answer = await ask(UNCACHED_PATH)

      expect(answer).toBe(fromNetwork)
      expect(requested).toHaveLength(1)
    },
  )

  it('rejects offline for a file that no cache has', async () => {
    const { ask } = runningWorker(offline)

    const response = ask(UNCACHED_PATH)

    expect(response).toBeDefined()
    await expect(response).rejects.toThrow(OFFLINE_MESSAGE)
  })

  it('writes to no cache while it answers', async () => {
    const { network } = recordingNetwork(new Response('from the network'))
    const { ask, puts } = runningWorker(network)

    const cached = await ask(WAITING_CHUNK)
    const fetched = await ask(UNCACHED_PATH)

    expect([cached?.status, fetched?.status]).toEqual([OK, OK])
    expect(puts).toEqual([])
  })
})
