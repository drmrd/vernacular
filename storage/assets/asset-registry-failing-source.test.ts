import { describe, expect, it } from 'vitest'
import { AssetRegistry } from './asset-registry'
import type { AssetSource, LibraryItem, TextureItem } from './asset-source'

const WORKING_SCOPE = 'pack:meadow-textures@1.0.0'

const chair: LibraryItem = {
  reference: { scope: WORKING_SCOPE, contentHash: 'a'.repeat(64) },
  name: 'Mid-century chair',
  kind: 'furniture',
  categories: ['seating'],
  eras: ['mid-century'],
  footprint: { width: 500, depth: 520 },
  height: 800,
}

const grass: TextureItem = {
  reference: { scope: WORKING_SCOPE, contentHash: 'b'.repeat(64) },
  name: 'Mown grass',
  categories: ['ground'],
  tileSize: { width: 1000, height: 1000 },
}

const workingPack: AssetSource = {
  id: WORKING_SCOPE,
  read: async () => undefined,
  list: async () => [chair],
  textures: async () => [grass],
}

const unreachablePack: AssetSource = {
  id: 'pack:offline-textures@1.0.0',
  read: async () => undefined,
  list: () => Promise.reject(new Error('manifest fetch failed')),
  textures: () => Promise.reject(new Error('manifest fetch failed')),
}

function registryWithAnUnreachablePack(): AssetRegistry {
  return new AssetRegistry([
    { kind: 'pack', source: unreachablePack },
    { kind: 'pack', source: workingPack },
  ])
}

describe('AssetRegistry with a source that fails to list', () => {
  it('lists the textures of the other packs when one pack fails to load', async () => {
    expect(await registryWithAnUnreachablePack().textures()).toEqual([grass])
  })

  it('lists the models of the other packs when one pack fails to load', async () => {
    expect(await registryWithAnUnreachablePack().list()).toEqual([chair])
  })
})
