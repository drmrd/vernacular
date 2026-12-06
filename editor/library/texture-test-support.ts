import type { TextureItem } from '../../session'
import { GRASS, TEXTURE_PACK_SCOPE } from '../paint/texture-picker-test-support'

export { TEXTURE_PACK_SCOPE }

/** One pack texture, with any field a test or story cares about overridden. */
export function textureItem(overrides: Partial<TextureItem> = {}): TextureItem {
  return { ...GRASS, ...overrides }
}

/** A texture of the sample pack that differs from the others in its hash, name, and tile size. */
export function packTexture(
  contentHash: string,
  name: string,
  tileSize: TextureItem['tileSize'],
): TextureItem {
  return textureItem({ reference: { scope: TEXTURE_PACK_SCOPE, contentHash }, name, tileSize })
}

/** Four distinct textures, for a shelf that shows more than one swatch. */
export function sampleTextures(): TextureItem[] {
  return [
    textureItem(),
    packTexture('brick-hash', 'Red brick', { width: 600, height: 300 }),
    packTexture('oak-hash', 'Oak boards', { width: 1200, height: 150 }),
    packTexture('hexagon-hash', 'Hexagon tile', { width: 200, height: 200 }),
  ]
}
