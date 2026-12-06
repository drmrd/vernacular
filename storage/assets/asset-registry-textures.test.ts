import { describe, expect, it } from 'vitest'
import { AssetRegistry } from './asset-registry'
import type { AssetSource, TextureItem } from './asset-source'
import { PackSource } from './pack-source'
import { InMemoryAssetSource } from './in-memory-asset-source'
import { GRASS_HASH, grassTextureAsset, texturePackSource } from './texture-pack-test-support'

const MODEL_HASH = '0'.repeat(64)

const CHAIR = {
  contentHash: MODEL_HASH,
  name: 'Mid-century chair',
  kind: 'furniture',
  mediaType: 'model/gltf-binary',
  license: 'CC0-1.0',
  attribution: 'Vernacular project',
  eras: ['mid-century'],
  categories: ['seating'],
  dimensions: { width: 500, depth: 520, height: 800 },
}

function sourceOfTextures(id: string, items: TextureItem[]): AssetSource {
  return { id, read: async () => undefined, textures: async () => items }
}

function mixedPack(): PackSource {
  return new PackSource({
    manifest: async () => ({
      packId: 'meadow-textures',
      version: '1.0.0',
      formatVersion: 2,
      license: 'CC0-1.0',
      attribution: 'Vernacular project',
      eras: ['mid-century'],
      categories: ['ground', 'seating'],
      assets: [CHAIR, grassTextureAsset(1000)],
    }),
    readAsset: async () => undefined,
    readThumbnail: async () => undefined,
  })
}

describe('AssetRegistry textures', () => {
  it('the registry lists the textures of listed sources only', async () => {
    const registry = new AssetRegistry([
      { kind: 'pack', source: texturePackSource('meadow-textures', 1000) },
      { kind: 'pack', source: texturePackSource('retired-textures', 500), listed: false },
      { kind: 'user', source: new InMemoryAssetSource('user', {}) },
    ])

    const textures = await registry.textures()

    expect(textures.map((texture) => texture.reference)).toEqual([
      { scope: 'pack:meadow-textures@1.0.0', contentHash: GRASS_HASH },
    ])
  })

  it('the registry lists the textures of a user source before those of a pack', async () => {
    const packTexture: TextureItem = {
      reference: { scope: 'pack:meadow-textures@1.0.0', contentHash: GRASS_HASH },
      name: 'Mown grass',
      categories: ['ground'],
      tileSize: { width: 1000, height: 1000 },
    }
    const userTexture: TextureItem = {
      reference: { scope: 'user', contentHash: '2'.repeat(64) },
      name: 'Painted boards',
      categories: ['floor'],
      tileSize: { width: 600, height: 600 },
    }
    const registry = new AssetRegistry([
      { kind: 'pack', source: sourceOfTextures('meadow-textures', [packTexture]) },
      { kind: 'user', source: sourceOfTextures('user', [userTexture]) },
    ])

    expect((await registry.textures()).map((texture) => texture.name)).toEqual([
      'Painted boards',
      'Mown grass',
    ])
  })

  it('the library list still holds models only', async () => {
    const registry = new AssetRegistry([{ kind: 'pack', source: mixedPack() }])

    const models = (await registry.list()).map((item) => item.name)
    const textures = (await registry.textures()).map((item) => item.name)

    expect({ models, textures }).toEqual({
      models: ['Mid-century chair'],
      textures: ['Mown grass'],
    })
  })
})
