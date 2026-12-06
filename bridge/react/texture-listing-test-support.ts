import { createElement, type ReactNode } from 'react'
import { render } from '@testing-library/react'
import { emptyAssetService, type AssetService, type TextureItem } from '../../session'
import { AssetRegistry } from '../../session/testing'
import { AssetRegistryProvider } from './asset-registry-context'

export const MEADOW: TextureItem = {
  reference: { scope: 'pack:meadow-textures@1.0.0', contentHash: 'meadow-hash' },
  name: 'Mown grass',
  categories: ['ground'],
  tileSize: { width: 1000, height: 1000 },
  eras: ['mid-century'],
  license: 'CC0-1.0',
  attribution: 'Vernacular project',
  mediaType: 'image/png',
}

function registryWith(textures: () => Promise<TextureItem[]>): AssetRegistry {
  const source = { id: MEADOW.reference.scope, read: async () => undefined, textures }
  return new AssetRegistry([{ kind: 'pack', source }])
}

/** A registry whose pack lists `textures` at once. */
export function registryListing(textures: TextureItem[]): AssetRegistry {
  return registryWith(async () => textures)
}

/** A registry whose listing never settles. */
export function pendingRegistry(): AssetRegistry {
  return registryWith(() => new Promise<TextureItem[]>(() => undefined))
}

/** A registry whose listing settles when the test calls `resolve`. */
export function deferredRegistry(): {
  registry: AssetRegistry
  resolve: (textures: TextureItem[]) => void
} {
  let resolve: (textures: TextureItem[]) => void = () => undefined
  const listing = new Promise<TextureItem[]>((done) => {
    resolve = done
  })
  return { registry: registryWith(() => listing), resolve }
}

/** A service whose texture listing rejects. */
export function rejectingRegistry(): AssetService {
  const base = emptyAssetService()
  return {
    resolve: (reference) => base.resolve(reference),
    describe: (reference) => base.describe(reference),
    list: () => base.list(),
    catalog: () => base.catalog(),
    thumbnail: (reference) => base.thumbnail(reference),
    textures: () => Promise.reject(new Error('offline')),
  }
}

/** A `renderHook` wrapper that provides `registry`. */
export function providerFor(registry: AssetService): (props: { children: ReactNode }) => ReactNode {
  return function Provider({ children }) {
    return createElement(AssetRegistryProvider, { registry, children })
  }
}

/** Renders `useHook` under `initial` and records every value it returns, across registry switches. */
export function renderProbe<T>(
  useHook: () => T,
  initial: AssetService,
): { rendered: () => T[]; latest: () => T; switchTo: (registry: AssetService) => void } {
  const rendered: T[] = []
  function Probe(): null {
    rendered.push(useHook())
    return null
  }
  const ui = (registry: AssetService) =>
    createElement(AssetRegistryProvider, { registry, children: createElement(Probe) })
  const view = render(ui(initial))
  return {
    rendered: () => rendered,
    latest: () => rendered.at(-1) as T,
    switchTo: (registry) => view.rerender(ui(registry)),
  }
}
