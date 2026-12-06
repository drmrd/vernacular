import type { ReactElement } from 'react'
import { AssetRegistryProvider } from '../../bridge'
import type { TextureItem } from '../../session'
import { AssetRegistry } from '../../session/testing'

const SCOPE = 'pack:meadow-textures@1.0.0'

export const GRASS: TextureItem = {
  reference: { scope: SCOPE, contentHash: 'grass-hash' },
  name: 'Mown grass',
  categories: ['ground'],
  tileSize: { width: 1000, height: 1000 },
}

export const BRICK: TextureItem = {
  reference: { scope: SCOPE, contentHash: 'brick-hash' },
  name: 'Red brick',
  categories: ['wall'],
  tileSize: { width: 600, height: 300 },
}

/** Wraps `ui` so the installed textures it lists are `textures`. */
export function withInstalledTextures(textures: TextureItem[], ui: ReactElement): ReactElement {
  const registry = new AssetRegistry([
    {
      kind: 'pack',
      source: { id: SCOPE, read: async () => undefined, textures: async () => textures },
    },
  ])
  return <AssetRegistryProvider registry={registry}>{ui}</AssetRegistryProvider>
}
