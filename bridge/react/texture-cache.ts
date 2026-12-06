import {
  formatAssetReference,
  type AssetDescription,
  type AssetReference,
  type AssetResolution,
} from '../../core'
import { markCacheHeld, type ImageTextureOptions, type TextureAppearance } from '../../engine'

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
   * Forgets the reference and frees its texture unless another reference still draws it. A
   * reference that is still loading is freed when it settles, under the same condition.
   */
  release(reference: AssetReference): void
  /**
   * Frees every texture the cache holds, one time each. A decode that settles after
   * `dispose()` is freed when it settles.
   */
  dispose(): void
}

function decodeKey(contentHash: string, colorSpace: ImageTextureOptions['colorSpace']): string {
  return JSON.stringify([contentHash, colorSpace])
}

type DecodeOnce = (key: string, bytes: Uint8Array, options: ImageTextureOptions) => Promise<Texture>

function createTextureStore(
  decode: TextureCacheOptions['decode'],
  disposeTexture: TextureCacheOptions['dispose'],
) {
  const decodes = new Map<string, Promise<Texture>>()
  const keyOfTexture = new Map<Texture, string>()
  let disposed = false

  const decodeOnce: DecodeOnce = (key, bytes, options) => {
    const existing = decodes.get(key)
    if (existing) return existing
    const started = decode(bytes, options).then((texture) => {
      markCacheHeld(texture)
      if (disposed) disposeTexture(texture)
      else {
        keyOfTexture.set(texture, key)
      }
      return texture
    })
    decodes.set(key, started)
    return started
  }

  function dispose(): void {
    disposed = true
    for (const texture of keyOfTexture.keys()) disposeTexture(texture)
    keyOfTexture.clear()
  }

  function free(texture: Texture): void {
    const key = keyOfTexture.get(texture)
    if (key === undefined) return
    keyOfTexture.delete(texture)
    decodes.delete(key)
    disposeTexture(texture)
  }

  return { decodeOnce, dispose, free }
}

interface CacheEntry {
  state: TextureState
  settled: Promise<void>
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

export function createTextureCache({ source, decode, dispose }: TextureCacheOptions): TextureCache {
  const { decodeOnce, dispose: disposeTextures, free } = createTextureStore(decode, dispose)
  const entries = new Map<string, CacheEntry>()

  function freeUnlessHeld(released: CacheEntry, key: string): void {
    const texture = released.state.appearance?.texture
    if (!texture || entries.has(key)) return
    const heldByAnother = [...entries.values()].some(
      ({ state }) => state.appearance?.texture === texture,
    )
    if (!heldByAnother) free(texture)
  }

  return {
    request(reference) {
      const key = formatAssetReference(reference)
      const existing = entries.get(key)
      if (existing) return existing.settled
      const entry: CacheEntry = {
        state: LOADING,
        settled: loadTexture(source, decodeOnce, reference).then((state) => {
          entry.state = state
        }),
      }
      entries.set(key, entry)
      return entry.settled
    },
    get(reference) {
      return entries.get(formatAssetReference(reference))?.state ?? LOADING
    },
    release(reference) {
      const key = formatAssetReference(reference)
      const entry = entries.get(key)
      entries.delete(key)
      if (entry?.state.status === 'loading')
        void entry.settled.then(() => freeUnlessHeld(entry, key))
      else if (entry) freeUnlessHeld(entry, key)
    },
    dispose: disposeTextures,
  }
}
