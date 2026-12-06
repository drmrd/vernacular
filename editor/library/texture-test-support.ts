import type { TextureItem } from '../../session'
import { GRASS, TEXTURE_PACK_SCOPE } from '../paint/texture-picker-test-support'

export { TEXTURE_PACK_SCOPE }

/** One pack texture, with any field a test or story cares about overridden. */
export function textureItem(overrides: Partial<TextureItem> = {}): TextureItem {
  return { ...GRASS, ...overrides }
}
