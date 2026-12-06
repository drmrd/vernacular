import { vi } from 'vitest'
import { resolvedAsset } from '../../core'
import type { AssetReference, AssetResolution, TextureDescription } from '../../core'
import type { TextureAppearance } from '../../engine'
import { createTextureCache } from './texture-cache'

type Texture = TextureAppearance['texture']

export const bytes = Uint8Array.of(1)

export const description: TextureDescription = {
  kind: 'texture',
  mediaType: 'image/png',
  image: { width: 512, height: 768 },
  tileSize: { width: 1000, height: 1500 },
  colorSpace: 'srgb',
}

export function cacheFor(
  describeFor: (asset: AssetReference) => TextureDescription,
  decode: () => Promise<Texture>,
  resolve: (asset: AssetReference) => Promise<AssetResolution> = async (asset) =>
    resolvedAsset(bytes, asset.scope),
) {
  const dispose = vi.fn<(texture: Texture) => void>()
  const cache = createTextureCache({
    source: { resolve, describe: async (asset) => describeFor(asset) },
    decode,
    dispose,
  })
  return { cache, dispose }
}

// The decode stays pending until the test settles or fails it, so a test can act while a texture loads.
export function cacheWithHandDecode(
  decoded: Texture,
  resolve?: (asset: AssetReference) => Promise<AssetResolution>,
) {
  let finishDecode: (texture: Texture) => void = () => {}
  let failDecodeWith: (reason: unknown) => void = () => {}
  let decodeStarted: () => void = () => {}
  const started = new Promise<void>((resolve) => (decodeStarted = resolve))
  const decode = vi.fn(
    () =>
      new Promise<Texture>((resolve, reject) => {
        finishDecode = resolve
        failDecodeWith = reject
        decodeStarted()
      }),
  )
  const { cache, dispose } = cacheFor(() => description, decode, resolve)
  const afterSettling = async (requests: Promise<void>[]) => {
    await Promise.all(requests)
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
  const settle = async (...requests: Promise<void>[]) => {
    finishDecode(decoded)
    await afterSettling(requests)
  }
  const failDecode = async (...requests: Promise<void>[]) => {
    failDecodeWith(new Error('decode failed'))
    await afterSettling(requests)
  }
  return { cache, dispose, decode, decoded, started, settle, failDecode }
}
