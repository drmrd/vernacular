// A test-support module: fixtures and queries the library specs share. Nothing
// under editor/ imports it outside a test, so the testing-library import here
// never reaches the shipped bundle.
import { screen } from '@testing-library/react'

import type { LibraryItem } from '../../core'
import type { TextureItem } from '../../session'
import { AssetRegistry, type AssetSource } from '../../session/testing'

/** A shipped-pack scope, so fixture items read as pack-sourced rather than imported. */
export const PACK_SCOPE = 'pack:vernacular-starter@1.0.0'
export const MID_CENTURY_CHAIR_NAME = 'Mid-century chair'
export const VICTORIAN_TABLE_NAME = 'Victorian oak table'

/** A texture of the same pack as the furniture fixtures, so one pack lists both. */
export const PACK_TEXTURE: TextureItem = {
  reference: { scope: PACK_SCOPE, contentHash: 't1' },
  name: 'Mown grass',
  categories: ['ground'],
  tileSize: { width: 1000, height: 1000 },
  eras: ['mid-century'],
  license: 'CC0-1.0',
  attribution: 'Vernacular project',
  mediaType: 'image/png',
}

const FOOTPRINT_MM = { width: 600, depth: 600 }
const HEIGHT_MM = 750

/** One pack-scoped furniture item, with any field a test cares about overridden. */
export function libraryItem(overrides: Partial<LibraryItem> = {}): LibraryItem {
  return {
    reference: { scope: PACK_SCOPE, contentHash: 'h1' },
    name: MID_CENTURY_CHAIR_NAME,
    kind: 'furniture',
    categories: [],
    eras: ['mid-century'],
    footprint: FOOTPRINT_MM,
    height: HEIGHT_MM,
    ...overrides,
  }
}

/** A source that lists the given items and textures and holds no bytes to read. */
export function listingSource(
  id: string,
  items: LibraryItem[],
  textures: TextureItem[] = [],
): AssetSource {
  return {
    id,
    read: async () => undefined,
    list: async () => items,
    textures: async () => textures,
  }
}

/**
 * A registry listing two pack items that no single filter keeps together: one
 * mid-century chair and one Victorian table. Both spell out their name and era
 * rather than leaning on the builder's defaults, so the pair reads as a pair.
 * The same pack lists `textures` too, for a library that shows both shelves.
 */
export function stockedRegistry(textures: TextureItem[] = []): AssetRegistry {
  const items = [
    libraryItem({
      name: MID_CENTURY_CHAIR_NAME,
      reference: { scope: PACK_SCOPE, contentHash: 'p1' },
      eras: ['mid-century'],
    }),
    libraryItem({
      name: VICTORIAN_TABLE_NAME,
      reference: { scope: PACK_SCOPE, contentHash: 'p2' },
      eras: ['victorian'],
    }),
  ]
  return new AssetRegistry([{ kind: 'pack', source: listingSource(PACK_SCOPE, items, textures) }])
}

/** The panel's furniture search control. */
export function searchBox(): HTMLElement {
  return screen.getByRole('searchbox', { name: /search furniture/i })
}
