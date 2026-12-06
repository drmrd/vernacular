import type { TextureItem } from '../../session'

/** A shipped-pack scope, so fixture textures read as pack-sourced. */
export const TEXTURE_PACK_SCOPE = 'pack:meadow-textures@1.0.0'

const ONE_METER_MM = 1000

/** One pack texture, with any field a test or story cares about overridden. */
export function textureItem(overrides: Partial<TextureItem> = {}): TextureItem {
  return {
    reference: { scope: TEXTURE_PACK_SCOPE, contentHash: 'grass-hash' },
    name: 'Mown grass',
    categories: ['ground'],
    tileSize: { width: ONE_METER_MM, height: ONE_METER_MM },
    eras: ['mid-century'],
    license: 'CC0-1.0',
    attribution: 'Vernacular project',
    mediaType: 'image/png',
    ...overrides,
  }
}
