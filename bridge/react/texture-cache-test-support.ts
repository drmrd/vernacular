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

// The first call resolves at once; every later call waits until the test calls open().
export function gatedResolve() {
  let calls = 0
  let open: () => void = () => {}
  const opened = new Promise<void>((done) => (open = done))
  const resolve = async (asset: AssetReference): Promise<AssetResolution> => {
    calls += 1
    if (calls > 1) await opened
    return resolvedAsset(bytes, asset.scope)
  }
  return { resolve, open: () => open() }
}

// Each decode stays pending until the test settles or fails it, so a test can act while a texture
// loads. Every decode produces its own texture, so `decodes` shows how many decodes ran and which
// texture a holder received.
export function cacheWithHandDecode(
  makeTexture: () => Texture,
  resolve?: (asset: AssetReference) => Promise<AssetResolution>,
) {
  const decodes: Texture[] = []
  const pending: { finish: () => void; fail: (reason: unknown) => void }[] = []
  let decodeStarted: () => void = () => {}
  const started = new Promise<void>((resolve) => (decodeStarted = resolve))
  const decode = vi.fn(
    () =>
      new Promise<Texture>((finish, fail) => {
        const texture = makeTexture()
        decodes.push(texture)
        pending.push({ finish: () => finish(texture), fail })
        decodeStarted()
      }),
  )
  const { cache, dispose } = cacheFor(() => description, decode, resolve)
  const afterSettling = async (requests: Promise<void>[]) => {
    await Promise.all(requests)
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
  const settle = async (...requests: Promise<void>[]) => {
    pending.splice(0).forEach(({ finish }) => finish())
    await afterSettling(requests)
  }
  const failDecode = async (...requests: Promise<void>[]) => {
    pending.splice(0).forEach(({ fail }) => fail(new Error('decode failed')))
    await afterSettling(requests)
  }
  return { cache, dispose, decode, decodes, started, settle, failDecode }
}
