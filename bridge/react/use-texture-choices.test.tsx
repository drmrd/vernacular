import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, renderHook, waitFor } from '@testing-library/react'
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
    let registry = registryListing([MEADOW])
    const { result, rerender } = renderHook(() => useTextureChoices(), {
      wrapper: ({ children }: { children: ReactNode }) => providerFor(registry)({ children }),
    })
    await waitFor(() => expect(result.current).toEqual([MEADOW]))

    registry = pendingRegistry()
    rerender()

    await waitFor(() => expect(result.current).toBeUndefined())
  })
})
