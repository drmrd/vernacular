import type { AssetDescription, AssetReference, AssetResolution } from '../../core'
import {
  AssetRegistry,
  InMemoryAssetCache,
  type AssetCache,
  type LibraryItem,
  type TextureItem,
} from '../../storage'

export interface AssetService {
  resolve(reference: AssetReference): Promise<AssetResolution>
  describe(reference: AssetReference): Promise<AssetDescription | undefined>
  /** Lists the listed sources; a source that fails to list is skipped, so this does not reject for one. */
  list(): Promise<LibraryItem[]>
  /** Lists every source, unlisted included; rejects when any source fails. */
  catalog(): Promise<LibraryItem[]>
  /** Textures of the listed sources; a failing source is skipped, so this does not reject for one. */
  textures(): Promise<TextureItem[]>
  thumbnail(reference: AssetReference): Promise<Uint8Array | undefined>
}

export function emptyAssetService(): AssetService {
  return new AssetRegistry([])
}

export function createMemoryAssetCache(): AssetCache {
  return new InMemoryAssetCache()
}
