import { describe, expect, it } from 'vitest'
import type { TextureItem } from './asset-source'
import { PackSource } from './pack-source'
import { GRASS_HASH, grassTextureAsset } from './texture-pack-test-support'

const PACK_SCOPE = 'pack:meadow-textures@2.0.0'
const THUMBNAIL_HASH = '2'.repeat(64)
const THUMBNAIL_BYTES = 4096

const PACK_FIELDS = {
  packId: 'meadow-textures',
  version: '2.0.0',
  license: 'CC0-1.0',
  attribution: 'Vernacular project',
  eras: ['mid-century'],
  categories: ['ground', 'seating'],
}

async function listTextures(...assets: unknown[]): Promise<TextureItem[]> {
  const source = new PackSource({
    manifest: async () => ({ ...PACK_FIELDS, formatVersion: 2, assets }),
    readAsset: async () => undefined,
    readThumbnail: async () => undefined,
  })
  return source.textures()
}

async function listOnlyTexture(...assets: unknown[]): Promise<TextureItem> {
  const [texture, ...rest] = await listTextures(...assets)
  expect(rest).toEqual([])
  if (texture === undefined) throw new Error('the pack listed no texture')
  return texture
}

describe('PackSource texture swatch fields', () => {
  it('a listed texture carries its eras, license, attribution, and media type', async () => {
    const texture = await listOnlyTexture({
      ...grassTextureAsset(1200),
      eras: ['victorian', 'edwardian'],
      license: 'CC-BY-4.0',
      attribution: 'The Vernacular Contributors',
      mediaType: 'image/webp',
    })

    expect(texture).toMatchObject({
      eras: ['victorian', 'edwardian'],
      license: 'CC-BY-4.0',
      attribution: 'The Vernacular Contributors',
      mediaType: 'image/webp',
    })
  })

  it('a texture with styles lists them, and a texture without styles has none', async () => {
    const [styled, plain] = await listTextures(
      { ...grassTextureAsset(1200), styles: ['arts-and-crafts', 'rustic'] },
      { ...grassTextureAsset(600), contentHash: '3'.repeat(64), name: 'Plain grass' },
    )

    expect(styled?.styles).toEqual(['arts-and-crafts', 'rustic'])
    expect(plain?.styles ?? []).toEqual([])
  })

  it('a texture whose manifest entry declares a thumbnail carries a thumbnail reference', async () => {
    const withThumbnail = {
      ...grassTextureAsset(1200),
      thumbnail: { contentHash: THUMBNAIL_HASH, byteLength: THUMBNAIL_BYTES },
    }

    const texture = await listOnlyTexture(withThumbnail)

    expect(texture.thumbnail).toEqual({ scope: PACK_SCOPE, contentHash: GRASS_HASH })
  })

  it('a texture with no declared thumbnail carries no thumbnail reference', async () => {
    const texture = await listOnlyTexture(grassTextureAsset(1200))

    expect(texture).not.toHaveProperty('thumbnail')
  })
})
