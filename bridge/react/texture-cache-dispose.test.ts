import { describe, it, expect, vi } from 'vitest'
import type { AssetReference } from '../../core'
import { Texture } from '../../engine/testing'
import { cacheWithHandDecode } from './texture-cache-test-support'

describe('createTextureCache after dispose', () => {
  const lawn: AssetReference = { scope: 'pack:lawn@1.0.0', contentHash: 'sha256-grass' }
  const field: AssetReference = { scope: 'pack:field@1.0.0', contentHash: 'sha256-clover' }

  const disposalsOf = (
    decodes: readonly Texture[],
    dispose: { mock: { calls: readonly unknown[][] } },
  ) =>
    decodes.map((texture) => dispose.mock.calls.filter(([disposed]) => disposed === texture).length)

  it('a texture requested after the cache is disposed is disposed once', async () => {
    const { cache, dispose, decodes, started, settle } = cacheWithHandDecode(() => new Texture())

    cache.dispose()
    const loading = cache.request(lawn)
    await started
    await settle(loading)
    cache.release(lawn)

    expect(decodes).toHaveLength(1)
    expect(disposalsOf(decodes, dispose)).toEqual([1])
  })

  it('textures requested before and after the cache is disposed are each disposed once', async () => {
    const { cache, dispose, decodes, started, settle } = cacheWithHandDecode(() => new Texture())
    const before = cache.request(field)
    await started
    await settle(before)

    cache.dispose()
    const after = cache.request(lawn)
    await vi.waitFor(() => expect(decodes).toHaveLength(2))
    await settle(after)
    cache.release(lawn)
    cache.release(field)

    expect(disposalsOf(decodes, dispose)).toEqual([1, 1])
  })
})
