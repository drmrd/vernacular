import { describe, it, expect, vi } from 'vitest'
import { resolvedAsset } from '../../core'
import type { AssetReference, TextureDescription } from '../../core'
import { Texture } from '../../engine/testing'
import { createTextureCache } from './texture-cache'

const bytes = new Uint8Array([1, 2, 3])
const description: TextureDescription = {
  kind: 'texture',
  mediaType: 'image/png',
  image: { width: 512, height: 768 },
  tileSize: { width: 1000, height: 1500 },
  colorSpace: 'srgb',
}

function cacheFor(
  describeFor: (asset: AssetReference) => TextureDescription,
  decode: () => Promise<Texture>,
) {
  const dispose = vi.fn<(texture: Texture) => void>()
  const cache = createTextureCache({
    source: {
      resolve: async (asset) => resolvedAsset(bytes, asset.scope),
      describe: async (asset) => describeFor(asset),
    },
    decode,
    dispose,
  })
  return { cache, dispose }
}

describe('createTextureCache release', () => {
  const lawn: AssetReference = { scope: 'pack:lawn@1.0.0', contentHash: 'sha256-grass' }
  const meadow: AssetReference = { scope: 'pack:meadow@1.0.0', contentHash: 'sha256-grass' }

  async function loadedCache(...references: AssetReference[]) {
    const { cache, dispose } = cacheFor(
      () => description,
      async () => new Texture(),
    )
    await Promise.all(references.map((asset) => cache.request(asset)))
    return { cache, dispose }
  }

  it('releasing one of two references to one decode keeps the texture drawn for the other', async () => {
    const { cache, dispose } = await loadedCache(lawn, meadow)
    const shared = cache.get(meadow).appearance?.texture

    cache.release(lawn)

    expect(dispose).not.toHaveBeenCalled()
    expect(cache.get(meadow).appearance?.texture).toBe(shared)
  })

  it('releasing a reference twice frees its texture one time', async () => {
    const { cache, dispose } = await loadedCache(lawn)
    const texture = cache.get(lawn).appearance?.texture

    cache.release(lawn)
    cache.release(lawn)

    expect(dispose).toHaveBeenCalledTimes(1)
    expect(dispose).toHaveBeenCalledWith(texture)
  })

  it('releasing after the cache is disposed does not free a texture twice', async () => {
    const { cache, dispose } = await loadedCache(lawn)

    cache.dispose()
    cache.release(lawn)

    expect(dispose).toHaveBeenCalledTimes(1)
  })

  function cacheWithHandDecode() {
    const decoded = new Texture()
    let finishDecode: (texture: Texture) => void = () => {}
    let decodeStarted: () => void = () => {}
    const started = new Promise<void>((resolve) => (decodeStarted = resolve))
    const { cache, dispose } = cacheFor(
      () => description,
      () =>
        new Promise<Texture>((resolve) => {
          finishDecode = resolve
          decodeStarted()
        }),
    )
    const settle = async (...requests: Promise<void>[]) => {
      finishDecode(decoded)
      await Promise.all(requests)
      await new Promise((resolve) => setTimeout(resolve, 0))
    }
    return { cache, dispose, decoded, started, settle }
  }

  it('a texture released while it loads is freed once when its decode settles', async () => {
    const { cache, dispose, decoded, started, settle } = cacheWithHandDecode()

    const loading = cache.request(lawn)
    await started
    cache.release(lawn)
    await settle(loading)

    expect(dispose).toHaveBeenCalledTimes(1)
    expect(dispose).toHaveBeenCalledWith(decoded)
    expect(cache.get(lawn).appearance).toBeUndefined()
  })

  it('a texture released while it loads and requested again stays drawn when its decode settles', async () => {
    const { cache, dispose, decoded, started, settle } = cacheWithHandDecode()

    const first = cache.request(lawn)
    await started
    cache.release(lawn)
    const second = cache.request(lawn)
    await settle(first, second)

    expect(dispose).not.toHaveBeenCalled()
    expect(cache.get(lawn).appearance?.texture).toBe(decoded)
  })
})
