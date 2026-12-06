import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, render, renderHook, waitFor } from '@testing-library/react'
import { emptyAssetService } from '../../session'
import type { AssetService } from '../../session'
import { AssetRegistry } from '../../session/testing'
import { wrapperFor } from './use-swatch-image-test-support'
import { textureItem, TEXTURE_PACK_SCOPE } from './texture-test-support'
import { AssetRegistryProvider, useTextureListing, type TextureListing } from '../../bridge'
import type { TextureItem } from '../../session'

afterEach(cleanup)

function deferredRegistry(): {
  registry: AssetRegistry
  resolve: (items: TextureItem[]) => void
} {
  let resolve: (items: TextureItem[]) => void = () => undefined
  const listing = new Promise<TextureItem[]>((done) => {
    resolve = done
  })
  const source = { id: TEXTURE_PACK_SCOPE, read: async () => undefined, textures: () => listing }
  return { registry: new AssetRegistry([{ kind: 'pack', source }]), resolve }
}

function renderListing(initial: AssetService): {
  switchTo: (registry: AssetService) => void
  rendered: () => TextureListing[]
} {
  const rendered: TextureListing[] = []
  function Probe(): null {
    rendered.push(useTextureListing())
    return null
  }
  const ui = (registry: AssetService) => (
    <AssetRegistryProvider registry={registry}>
      <Probe />
    </AssetRegistryProvider>
  )
  const view = render(ui(initial))
  return { switchTo: (registry) => view.rerender(ui(registry)), rendered: () => rendered }
}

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

  it('shows loading, never the textures of the previous registry, once the registry changes', async () => {
    const settled = deferredRegistry()
    const view = renderListing(settled.registry)
    settled.resolve([textureItem()])
    await waitFor(() => {
      expect(view.rendered().at(-1)).toEqual({ status: 'ready', items: [textureItem()] })
    })
    const before = view.rendered().length

    view.switchTo(deferredRegistry().registry)

    const afterSwitch = view.rendered().slice(before)
    expect(afterSwitch.length).toBeGreaterThan(0)
    expect(afterSwitch).toSatisfy((all: TextureListing[]) =>
      all.every((listing) => listing.status === 'loading'),
    )
  })

  it('drops the result of a registry that was replaced, even when it settles last', async () => {
    const replaced = deferredRegistry()
    const current = deferredRegistry()
    const view = renderListing(replaced.registry)
    view.switchTo(current.registry)
    const currentItems = [textureItem({ name: 'Red brick' })]
    current.resolve(currentItems)
    await waitFor(() => {
      expect(view.rendered().at(-1)).toEqual({ status: 'ready', items: currentItems })
    })

    replaced.resolve([textureItem({ name: 'Mown grass' })])
    await act(async () => {
      await Promise.resolve()
    })

    expect(view.rendered().at(-1)).toEqual({ status: 'ready', items: currentItems })
  })
})
