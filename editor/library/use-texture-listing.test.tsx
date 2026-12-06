import { describe, expect, it } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { emptyAssetService } from '../../session'
import type { AssetService } from '../../session'
import { AssetRegistry } from '../../session/testing'
import { wrapperFor } from './use-swatch-image-test-support'
import { textureItem, TEXTURE_PACK_SCOPE } from './texture-test-support'
import { useTextureListing } from './use-texture-listing'

describe('useTextureListing', () => {
  it('is loading, then ready with the textures of the registry', async () => {
    const textures = [textureItem(), textureItem({ name: 'Red brick' })]
    const registry = new AssetRegistry([
      {
        kind: 'pack',
        source: {
          id: TEXTURE_PACK_SCOPE,
          read: async () => undefined,
          textures: async () => textures,
        },
      },
    ])
    const { result } = renderHook(() => useTextureListing(), { wrapper: wrapperFor(registry) })

    expect(result.current).toEqual({ status: 'loading' })

    await waitFor(() => {
      expect(result.current).toEqual({ status: 'ready', items: textures })
    })
  })

  it('is failed when the listing rejects', async () => {
    const base = emptyAssetService()
    const registry: AssetService = {
      resolve: (reference) => base.resolve(reference),
      describe: (reference) => base.describe(reference),
      list: () => base.list(),
      catalog: () => base.catalog(),
      thumbnail: (reference) => base.thumbnail(reference),
      textures: () => Promise.reject(new Error('offline')),
    }
    const { result } = renderHook(() => useTextureListing(), { wrapper: wrapperFor(registry) })

    await waitFor(() => {
      expect(result.current).toEqual({ status: 'failed' })
    })
  })
})
