import type { AssetReference } from '../../core'

export type ModelStatus = 'loading' | 'ready' | 'failed'

export interface ModelEntry<TModel> {
  status: ModelStatus
  template?: TModel
}

export interface ModelCacheDeps<TModel> {
  resolve: (ref: AssetReference, signal: AbortSignal) => Promise<Uint8Array | undefined>
  parse: (bytes: Uint8Array) => Promise<TModel>
  dispose: (model: TModel) => void
  maxConcurrent?: number
  maxTemplates?: number
}

export interface FurnitureModelCache<TModel> {
  request(ref: AssetReference): void
  /** Loads a failed model once more; for one still loading, once more if that load fails. */
  retry(contentHash: string): void
  /** Loads every failed model once more; for each one still loading, once more if that load fails. */
  retryFailed(): void
  get(contentHash: string): ModelEntry<TModel> | undefined
  onChange(listener: () => void): () => void
  markLiveHashes(hashes: Iterable<string>): void
  dispose(): void
}

const DEFAULT_MAX_CONCURRENT = 4
const DEFAULT_MAX_TEMPLATES = 128

interface ReadyEntry<TModel> {
  status: 'ready'
  template: TModel
}

interface LoadingEntry {
  status: 'loading'
  ref: AssetReference
  /** Set when a retry came during the load. */
  retryIfFailed?: boolean
}

interface FailedEntry {
  status: 'failed'
  ref: AssetReference
}

type CachedEntry<TModel> = ReadyEntry<TModel> | LoadingEntry | FailedEntry

interface CacheState<TModel> {
  deps: ModelCacheDeps<TModel>
  entries: Map<string, CachedEntry<TModel>>
  listeners: Set<() => void>
  queue: AssetReference[]
  inFlight: number
  maxConcurrent: number
  liveHashes: Set<string>
  maxTemplates: number
  disposed: boolean
  abortController: AbortController
}

function createState<TModel>(deps: ModelCacheDeps<TModel>): CacheState<TModel> {
  return {
    deps,
    entries: new Map(),
    listeners: new Set(),
    queue: [],
    inFlight: 0,
    maxConcurrent: deps.maxConcurrent ?? DEFAULT_MAX_CONCURRENT,
    liveHashes: new Set(),
    maxTemplates: deps.maxTemplates ?? DEFAULT_MAX_TEMPLATES,
    disposed: false,
    abortController: new AbortController(),
  }
}

function notify<TModel>(state: CacheState<TModel>): void {
  for (const listener of state.listeners) listener()
}

function settleFailed<TModel>(
  state: CacheState<TModel>,
  ref: AssetReference,
  reason: unknown,
): void {
  const entry = state.entries.get(ref.contentHash)
  const retryIfFailed = entry?.status === 'loading' && entry.retryIfFailed
  state.entries.set(ref.contentHash, { status: 'failed', ref })
  console.warn(`Failed to load furniture model ${ref.contentHash}`, reason)
  notify(state)
  if (retryIfFailed) startLoad(state, ref)
}

async function runLoad<TModel>(state: CacheState<TModel>, ref: AssetReference): Promise<void> {
  try {
    const bytes = await state.deps.resolve(ref, state.abortController.signal)
    if (state.disposed) return
    if (bytes === undefined) {
      settleFailed(state, ref, new Error(`No bytes resolved for ${ref.contentHash}`))
      return
    }
    const template = await state.deps.parse(bytes)
    if (state.disposed) {
      // dispose the orphan template so its GPU resources do not leak
      state.deps.dispose(template)
      return
    }
    state.entries.set(ref.contentHash, { status: 'ready', template })
    notify(state)
  } catch (error) {
    if (state.disposed) return
    settleFailed(state, ref, error)
  } finally {
    state.inFlight -= 1
    if (!state.disposed) pump(state)
  }
}

function pump<TModel>(state: CacheState<TModel>): void {
  while (state.inFlight < state.maxConcurrent) {
    const ref = state.queue.shift()
    if (ref === undefined) break
    state.inFlight += 1
    void runLoad(state, ref)
  }
}

function startLoad<TModel>(state: CacheState<TModel>, ref: AssetReference): void {
  state.entries.set(ref.contentHash, { status: 'loading', ref })
  state.queue.push(ref)
  pump(state)
}

function retryLoad<TModel>(state: CacheState<TModel>, contentHash: string): void {
  const entry = state.entries.get(contentHash)
  if (entry?.status === 'failed') startLoad(state, entry.ref)
  if (entry?.status === 'loading') {
    state.entries.set(contentHash, { ...entry, retryIfFailed: true })
  }
}

function retryFailedLoads<TModel>(state: CacheState<TModel>): void {
  for (const contentHash of state.entries.keys()) retryLoad(state, contentHash)
}

function countReady<TModel>(state: CacheState<TModel>): number {
  let count = 0
  for (const entry of state.entries.values()) {
    if (entry.status === 'ready') count += 1
  }
  return count
}

function oldestEvictable<TModel>(
  state: CacheState<TModel>,
): [string, ModelEntry<TModel>] | undefined {
  for (const [hash, entry] of state.entries) {
    if (entry.status === 'ready' && !state.liveHashes.has(hash)) return [hash, entry]
  }
  return undefined
}

function evict<TModel>(state: CacheState<TModel>): void {
  let readyCount = countReady(state)
  while (readyCount > state.maxTemplates) {
    const victim = oldestEvictable(state)
    if (victim === undefined) break
    const [hash, entry] = victim
    if (entry.template !== undefined) state.deps.dispose(entry.template)
    state.entries.delete(hash)
    readyCount -= 1
  }
}

function disposeCache<TModel>(state: CacheState<TModel>): void {
  state.disposed = true
  state.abortController.abort()
  state.listeners.clear()
  for (const entry of state.entries.values()) {
    if (entry.status === 'ready' && entry.template !== undefined) state.deps.dispose(entry.template)
  }
  state.entries.clear()
  state.queue.length = 0
}

export function createFurnitureModelCache<TModel>(
  deps: ModelCacheDeps<TModel>,
): FurnitureModelCache<TModel> {
  const state = createState(deps)
  return {
    request(ref) {
      if (state.disposed) return
      if (state.entries.has(ref.contentHash)) return
      startLoad(state, ref)
    },
    retry(contentHash) {
      retryLoad(state, contentHash)
    },
    retryFailed() {
      retryFailedLoads(state)
    },
    get(contentHash) {
      return state.entries.get(contentHash)
    },
    onChange(listener) {
      state.listeners.add(listener)
      return () => {
        state.listeners.delete(listener)
      }
    },
    markLiveHashes(hashes) {
      state.liveHashes = new Set(hashes)
      evict(state)
    },
    dispose() {
      disposeCache(state)
    },
  }
}
