import { describe, expect, it } from 'vitest'
import { PackSource } from './pack-source'
import { GRASS_HASH, grassTextureAsset } from './texture-pack-test-support'

const MODEL_HASH = '0'.repeat(64)
const PACK_SCOPE = 'pack:meadow-textures@2.0.0'

const CHAIR = {
  contentHash: MODEL_HASH,
  name: 'Mid-century chair',
  kind: 'furniture',
  license: 'CC0-1.0',
  attribution: 'Vernacular project',
  eras: ['mid-century'],
  categories: ['seating'],
  dimensions: { width: 500, depth: 520, height: 800 },
}

const PACK_FIELDS = {
  packId: 'meadow-textures',
  version: '2.0.0',
  license: 'CC0-1.0',
  attribution: 'Vernacular project',
  eras: ['mid-century'],
  categories: ['ground', 'seating'],
}

function sourceOver(manifest: unknown): PackSource {
  return new PackSource({
    manifest: async () => manifest,
    readAsset: async () => undefined,
    readThumbnail: async () => undefined,
  })
}

describe('PackSource textures', () => {
  it('a pack source lists its textures with name, categories, and tile size', async () => {
    const source = sourceOver({
      ...PACK_FIELDS,
      formatVersion: 2,
      assets: [grassTextureAsset(1200), { ...CHAIR, mediaType: 'model/gltf-binary' }],
    })

    const textures = await source.textures()

    expect(textures).toEqual([
      {
        reference: { scope: PACK_SCOPE, contentHash: GRASS_HASH },
        name: 'Mown grass',
        categories: ['ground'],
        tileSize: { width: 1200, height: 1200 },
      },
    ])
  })

  it('a format 1 pack lists no texture', async () => {
    const source = sourceOver({
      ...PACK_FIELDS,
      assets: [CHAIR, { ...CHAIR, contentHash: GRASS_HASH, name: 'Old image', kind: 'texture' }],
    })

    expect(await source.textures()).toEqual([])
  })

  it('a pack whose texture names no tile size lists no texture', async () => {
    const withoutTileSize = { ...grassTextureAsset(1200), tileSize: undefined }
    const source = sourceOver({ ...PACK_FIELDS, formatVersion: 2, assets: [withoutTileSize] })

    expect(await source.textures()).toEqual([])
  })
})
