import { afterEach, describe, it, expect, vi } from 'vitest'
import type { AssetReference } from '../../core'
import { Texture } from '../../engine/testing'
import {
  cacheFor,
  cacheWithHandDecode,
  description,
  gatedResolve,
} from './texture-cache-test-support'

describe('createTextureCache release', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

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

  it('a texture released while it loads is freed once when its decode settles', async () => {
    const { cache, dispose, decodes, started, settle } = cacheWithHandDecode(() => new Texture())

    const loading = cache.request(lawn)
    await started
    cache.release(lawn)
    await settle(loading)

    expect(dispose).toHaveBeenCalledTimes(1)
    expect(dispose).toHaveBeenCalledWith(decodes[0])
    expect(cache.get(lawn).appearance).toBeUndefined()
  })

  it('a texture released while it loads and requested again stays drawn when its decode settles', async () => {
    const { cache, dispose, decodes, started, settle } = cacheWithHandDecode(() => new Texture())

    const first = cache.request(lawn)
    await started
    cache.release(lawn)
    const second = cache.request(lawn)
    await settle(first, second)

    expect(dispose).not.toHaveBeenCalled()
    expect(cache.get(lawn).appearance?.texture).toBe(decodes[0])
  })

  it('a texture released while it loads fails quietly when its decode fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { cache, dispose, started, failDecode } = cacheWithHandDecode(() => new Texture())

    const loading = cache.request(lawn)
    await started
    cache.release(lawn)
    await failDecode(loading)

    expect(warn).toHaveBeenCalledTimes(1)
    expect(dispose).not.toHaveBeenCalled()
  })

  it('releasing a reference twice while it loads frees its texture one time', async () => {
    const { cache, dispose, decodes, started, settle } = cacheWithHandDecode(() => new Texture())

    const loading = cache.request(lawn)
    await started
    cache.release(lawn)
    cache.release(lawn)
    await settle(loading)

    expect(dispose).toHaveBeenCalledTimes(1)
    expect(dispose).toHaveBeenCalledWith(decodes[0])
  })

  it('a reference released, requested again, and released again while it loads is decoded and freed once', async () => {
    const { cache, dispose, decode, decodes, started, settle } = cacheWithHandDecode(
      () => new Texture(),
    )

    const first = cache.request(lawn)
    await started
    cache.release(lawn)
    const second = cache.request(lawn)
    cache.release(lawn)
    await settle(first, second)

    expect(decode).toHaveBeenCalledTimes(1)
    expect(dispose).toHaveBeenCalledTimes(1)
    expect(dispose).toHaveBeenCalledWith(decodes[0])
  })

  it('disposing the cache while a release waits frees the texture one time', async () => {
    const { cache, dispose, decodes, started, settle } = cacheWithHandDecode(() => new Texture())

    const loading = cache.request(lawn)
    await started
    cache.release(lawn)
    cache.dispose()
    await settle(loading)

    expect(dispose).toHaveBeenCalledTimes(1)
    expect(dispose).toHaveBeenCalledWith(decodes[0])
  })

  it('a texture released while it loads and requested again before that request resolves stays drawn, decoded once', async () => {
    const { resolve, open } = gatedResolve()
    const { cache, dispose, decode, decodes, started, settle } = cacheWithHandDecode(
      () => new Texture(),
      resolve,
    )

    const first = cache.request(lawn)
    await started
    cache.release(lawn)
    const second = cache.request(lawn)
    await settle(first)
    open()
    await settle(second)

    expect(dispose).not.toHaveBeenCalled()
    expect(decode).toHaveBeenCalledTimes(1)
    expect(cache.get(lawn).appearance?.texture).toBe(decodes[0])
  })
})
