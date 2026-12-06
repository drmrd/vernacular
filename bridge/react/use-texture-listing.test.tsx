import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import {
  deferredRegistry,
  MEADOW,
  providerFor,
  registryListing,
  rejectingRegistry,
  renderProbe,
} from './texture-listing-test-support'
import { useTextureListing, type TextureListing } from './use-texture-listing'

afterEach(cleanup)

const BRICK = {
  ...MEADOW,
  reference: { ...MEADOW.reference, contentHash: 'brick-hash' },
  name: 'Red brick',
}

describe('useTextureListing', () => {
  it('is loading, then ready with the textures of the registry', async () => {
    const textures = [MEADOW, BRICK]
    const { result } = renderHook(() => useTextureListing(), {
      wrapper: providerFor(registryListing(textures)),
    })

    expect(result.current).toEqual({ status: 'loading' })

    await waitFor(() => {
      expect(result.current).toEqual({ status: 'ready', items: textures })
    })
  })

  it('is failed when the listing rejects', async () => {
    const { result } = renderHook(() => useTextureListing(), {
      wrapper: providerFor(rejectingRegistry()),
    })

    await waitFor(() => {
      expect(result.current).toEqual({ status: 'failed' })
    })
  })

  it('shows loading, never the textures of the previous registry, once the registry changes', async () => {
    const settled = deferredRegistry()
    const view = renderProbe(useTextureListing, settled.registry)
    settled.resolve([MEADOW])
    await waitFor(() => {
      expect(view.latest()).toEqual({ status: 'ready', items: [MEADOW] })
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
    const view = renderProbe(useTextureListing, replaced.registry)
    view.switchTo(current.registry)
    current.resolve([BRICK])
    await waitFor(() => {
      expect(view.latest()).toEqual({ status: 'ready', items: [BRICK] })
    })

    replaced.resolve([MEADOW])
    await act(async () => {
      await Promise.resolve()
    })

    expect(view.latest()).toEqual({ status: 'ready', items: [BRICK] })
  })
})
