import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, render, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { AssetRegistry } from '../../session/testing'
import { AssetRegistryProvider } from './asset-registry-context'
import { useTextureChoices } from './use-texture-choices'

afterEach(cleanup)

const MEADOW = {
  reference: { scope: 'pack:meadow-textures@1.0.0' as const, contentHash: 'meadow-hash' },
  name: 'Mown grass',
  categories: ['ground'],
  tileSize: { width: 1000, height: 1000 },
  eras: ['mid-century'],
  license: 'CC0-1.0',
  attribution: 'Vernacular project',
  mediaType: 'image/png' as const,
}

function registryListing(textures: (typeof MEADOW)[]): AssetRegistry {
  return new AssetRegistry([
    {
      kind: 'pack',
      source: {
        id: MEADOW.reference.scope,
        read: async () => undefined,
        textures: async () => textures,
      },
    },
  ])
}

function pendingRegistry(): AssetRegistry {
  return new AssetRegistry([
    {
      kind: 'pack',
      source: {
        id: MEADOW.reference.scope,
        read: async () => undefined,
        textures: () => new Promise<(typeof MEADOW)[]>(() => undefined),
      },
    },
  ])
}

function providerFor(registry: AssetRegistry) {
  return ({ children }: { children: ReactNode }) => (
    <AssetRegistryProvider registry={registry}>{children}</AssetRegistryProvider>
  )
}

function deferredRegistry() {
  let resolve: (textures: (typeof MEADOW)[]) => void = () => undefined
  const listing = new Promise<(typeof MEADOW)[]>((done) => {
    resolve = done
  })
  const registry = new AssetRegistry([
    {
      kind: 'pack',
      source: { id: MEADOW.reference.scope, read: async () => undefined, textures: () => listing },
    },
  ])
  return { registry, resolve }
}

function renderChoices(initial: AssetRegistry) {
  let latest: ReturnType<typeof useTextureChoices>
  function Probe() {
    latest = useTextureChoices()
    return null
  }
  const ui = (registry: AssetRegistry) => (
    <AssetRegistryProvider registry={registry}>
      <Probe />
    </AssetRegistryProvider>
  )
  const view = render(ui(initial))
  return {
    choices: () => latest,
    switchTo: (registry: AssetRegistry) => view.rerender(ui(registry)),
  }
}

describe('useTextureChoices', () => {
  it('the hook gives no choices until the listing resolves, then the textures of the registry', async () => {
    const { result } = renderHook(() => useTextureChoices(), {
      wrapper: providerFor(registryListing([MEADOW])),
    })

    expect(result.current).toBeUndefined()
    await waitFor(() => expect(result.current).toEqual([MEADOW]))
  })

  it('the hook resolves an empty listing to an empty list', async () => {
    const { result } = renderHook(() => useTextureChoices(), {
      wrapper: providerFor(registryListing([])),
    })

    await waitFor(() => expect(result.current).toEqual([]))
  })

  it('the hook gives no choices again while a newly given registry is still listing', async () => {
    const view = renderChoices(registryListing([MEADOW]))
    await waitFor(() => expect(view.choices()).toEqual([MEADOW]))

    view.switchTo(pendingRegistry())

    await waitFor(() => expect(view.choices()).toBeUndefined())
  })

  it('the hook ignores the listing of an old registry that resolves after the switch', async () => {
    const slow = deferredRegistry()
    const view = renderChoices(slow.registry)

    view.switchTo(pendingRegistry())
    slow.resolve([MEADOW])
    await act(async () => {
      await Promise.resolve()
    })

    expect(view.choices()).toBeUndefined()
  })

  it('switching from one registry to another and back gives no choices until the first lists again', async () => {
    const first = deferredRegistry()
    const view = renderChoices(first.registry)
    first.resolve([MEADOW])
    await waitFor(() => expect(view.choices()).toEqual([MEADOW]))

    view.switchTo(pendingRegistry())
    const again = deferredRegistry()
    view.switchTo(again.registry)

    await waitFor(() => expect(view.choices()).toBeUndefined())
    again.resolve([MEADOW])
    await waitFor(() => expect(view.choices()).toEqual([MEADOW]))
  })
})
