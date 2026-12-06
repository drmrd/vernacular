import { afterEach, describe, it, expect, vi } from 'vitest'
import type { AssetReference } from '../../core'
import { Texture } from '../../engine/testing'
import { cacheWithHandDecode, gatedResolve } from './texture-cache-test-support'

describe('createTextureCache shared decode', () => {
  const lawn: AssetReference = { scope: 'pack:lawn@1.0.0', contentHash: 'sha256-grass' }
  const meadow: AssetReference = { scope: 'pack:meadow@1.0.0', contentHash: 'sha256-grass' }

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('a reference that gets a shared decode as it settles draws a texture that was never freed', async () => {
    const { resolve, open } = gatedResolve()
    const { cache, dispose, started, settle } = cacheWithHandDecode(() => new Texture(), resolve)

    const releasing = cache.request(lawn)
    await started
    cache.release(lawn)
    const joining = cache.request(meadow)
    await new Promise((done) => setTimeout(done, 0))
    const releasingSettled = settle(releasing)
    open()
    await releasingSettled
    await settle(joining)

    const drawn = cache.get(meadow).appearance?.texture
    expect(drawn).toBeDefined()
    expect(dispose).not.toHaveBeenCalledWith(drawn)
  })

  it('a texture released, requested again and released again while it loads is decoded once and freed once', async () => {
    const { resolve, open } = gatedResolve()
    const { cache, dispose, decode, decodes, started, settle } = cacheWithHandDecode(
      () => new Texture(),
      resolve,
    )

    const first = cache.request(lawn)
    await started
    cache.release(lawn)
    const second = cache.request(lawn)
    cache.release(lawn)
    await settle(first)
    open()
    await new Promise((done) => setTimeout(done, 0))
    await settle(second)

    expect(decode).toHaveBeenCalledTimes(1)
    expect(dispose).toHaveBeenCalledTimes(1)
    expect(dispose).toHaveBeenCalledWith(decodes[0])
  })

  it('a texture released while it loads warns when freeing it fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { cache, dispose, started, settle } = cacheWithHandDecode(() => new Texture())
    dispose.mockImplementation(() => {
      throw new Error('dispose failed')
    })
    const loading = cache.request(lawn)
    await started
    cache.release(lawn)
    await settle(loading)
    expect(warn).toHaveBeenCalledWith('Failed to free a texture', expect.any(Error))
  })
})
