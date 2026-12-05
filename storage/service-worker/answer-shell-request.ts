import type { ShellCacheStorageLike } from './shell-cache'

/** How long the network gets to answer the shell document before the cached copy is used. */
export const SHELL_DOCUMENT_TIMEOUT_MS = 3000

const FIRST_SERVER_ERROR_STATUS = 500
const SHELL_DOCUMENT_KEY = '/'

export interface AnswerShellDeps {
  readonly caches: ShellCacheStorageLike
  readonly fetchFn: (request: Request) => Promise<Response>
  readonly cacheName: string
}

/** The network response, or undefined when the fetch fails or the limit passes first. */
async function responseWithinLimit(network: Promise<Response>): Promise<Response | undefined> {
  let timer: number | undefined
  const limit = new Promise<undefined>((resolve) => {
    timer = setTimeout(resolve, SHELL_DOCUMENT_TIMEOUT_MS)
  })
  try {
    return await Promise.race([network, limit])
  } catch {
    return undefined
  } finally {
    clearTimeout(timer)
  }
}

/** Answer the shell document from the network, falling back to the cached copy of this build. */
export async function answerShellDocument(
  deps: AnswerShellDeps,
  request: Request,
): Promise<Response> {
  const network = deps.fetchFn(request)
  const quick = await responseWithinLimit(network)
  if (quick !== undefined && quick.status < FIRST_SERVER_ERROR_STATUS) {
    return quick
  }
  const cache = await deps.caches.open(deps.cacheName)
  const cached = await cache.match(SHELL_DOCUMENT_KEY)
  if (cached !== undefined) {
    return cached
  }
  return quick ?? network
}
