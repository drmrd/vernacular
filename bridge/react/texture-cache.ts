import {
  formatAssetReference,
  type AssetDescription,
  type AssetReference,
  type AssetResolution,
} from '../../core'
import { type ImageTextureOptions, type TextureAppearance } from '../../engine'
import { TextureDecodeStore, type DecodeSlot } from './texture-decode-store'

export type TextureStatus = 'loading' | 'ready' | 'failed'

export interface TextureState {
  status: TextureStatus
  appearance?: TextureAppearance
}

export interface TextureSource {
  resolve(reference: AssetReference): Promise<AssetResolution>
  describe(reference: AssetReference): Promise<AssetDescription | undefined>
}

type Texture = TextureAppearance['texture']

export interface TextureCacheOptions {
  source: TextureSource
  decode(bytes: Uint8Array, options: ImageTextureOptions): Promise<Texture>
  dispose(texture: Texture): void
}

export interface TextureCache {
  request(reference: AssetReference): Promise<void>
  get(reference: AssetReference): TextureState
  /**
   * Forgets the reference and drops its hold on the decoded texture. Every reference that
   * shares the image and color space shares one decode and holds it from the moment its load
   * reaches it. The texture is freed once no reference holds the decode and the decode has
   * settled. A reference released while it loads lets go when its load settles, unless it is
   * requested again first.
   */
  release(reference: AssetReference): void
  /**
   * Frees every texture the cache holds, one time each. A decode that settles after
   * `dispose()` is freed when it settles. A disposed cache is not used again: a later request
   * still decodes and settles `ready` with a texture the cache has already freed, so a caller
   * must not draw from it.
   */
  dispose(): void
}

function decodeKey(contentHash: string, colorSpace: ImageTextureOptions['colorSpace']): string {
  return JSON.stringify([contentHash, colorSpace])
}

type DecodeOnce = (key: string, bytes: Uint8Array, options: ImageTextureOptions) => Promise<Texture>

interface CacheEntry {
  state: TextureState
  settled: Promise<void>
  held?: DecodeSlot
}

export const LOADING: TextureState = { status: 'loading' }
const FAILED: TextureState = { status: 'failed' }

function warnAndFail(contentHash: string, reason: unknown): TextureState {
  console.warn(`Failed to load texture ${contentHash}`, reason)
  return FAILED
}

async function loadTexture(
  source: TextureSource,
  decodeOnce: DecodeOnce,
  reference: AssetReference,
): Promise<TextureState> {
  try {
    const [description, resolution] = await Promise.all([
      source.describe(reference),
      source.resolve(reference),
    ])
    if (!description) return warnAndFail(reference.contentHash, 'no description for the asset')
    if (description.kind !== 'texture') {
      return warnAndFail(
        reference.contentHash,
        `description kind is ${description.kind}, not texture`,
      )
    }
    if (resolution.outcome !== 'resolved') {
      return warnAndFail(
        reference.contentHash,
        `image is missing: the asset did not resolve in ${reference.scope}`,
      )
    }
    const { mediaType, colorSpace, tileSize } = description
    const texture = await decodeOnce(
      decodeKey(reference.contentHash, colorSpace),
      resolution.bytes,
      { mediaType, colorSpace },
    )
    return { status: 'ready', appearance: { texture, tileSize } }
  } catch (reason) {
    return warnAndFail(reference.contentHash, reason)
  }
}

function warnFreeFailure(reason: unknown): void {
  console.warn('Failed to free a texture', reason)
}

class CacheEntries {
  readonly #active = new Map<string, CacheEntry>()
  readonly #releasing = new Map<string, CacheEntry>()
  readonly #store: TextureDecodeStore

  constructor(store: TextureDecodeStore) {
    this.#store = store
  }

  get(key: string): CacheEntry | undefined {
    return this.#active.get(key)
  }

  findOrRevive(key: string): CacheEntry | undefined {
    const waiting = this.#releasing.get(key)
    if (!waiting) return this.#active.get(key)
    this.#releasing.delete(key)
    this.#active.set(key, waiting)
    return waiting
  }

  add(key: string, entry: CacheEntry): void {
    this.#active.set(key, entry)
  }

  release(key: string): void {
    const entry = this.#active.get(key)
    if (!entry) return
    this.#active.delete(key)
    if (entry.state.status === 'loading') {
      this.#releasing.set(key, entry)
      entry.settled.then(() => this.#letGoOnceSettled(key, entry)).catch(warnFreeFailure)
    } else this.#letGo(entry)
  }

  #letGoOnceSettled(key: string, entry: CacheEntry): void {
    if (this.#releasing.get(key) !== entry) return
    this.#releasing.delete(key)
    this.#letGo(entry)
  }

  #letGo(entry: CacheEntry): void {
    if (entry.held) this.#store.letGo(entry.held)
  }
}

export function createTextureCache({ source, decode, dispose }: TextureCacheOptions): TextureCache {
  const store = new TextureDecodeStore({ decode, dispose })
  const entries = new CacheEntries(store)

  function holdFor(entry: CacheEntry): DecodeOnce {
    return (key, bytes, options) => {
      entry.held = store.hold(key, bytes, options)
      return entry.held.pending
    }
  }

  return {
    request(reference) {
      const key = formatAssetReference(reference)
      const existing = entries.findOrRevive(key)
      if (existing) return existing.settled
      const entry: CacheEntry = { state: LOADING, settled: Promise.resolve() }
      entry.settled = loadTexture(source, holdFor(entry), reference).then((state) => {
        entry.state = state
      })
      entries.add(key, entry)
      return entry.settled
    },
    get(reference) {
      return entries.get(formatAssetReference(reference))?.state ?? LOADING
    },
    release(reference) {
      entries.release(formatAssetReference(reference))
    },
    dispose() {
      store.dispose()
    },
  }
}
