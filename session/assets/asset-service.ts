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
  list(): Promise<LibraryItem[]>
  catalog(): Promise<LibraryItem[]>
  textures(): Promise<TextureItem[]>
  thumbnail(reference: AssetReference): Promise<Uint8Array | undefined>
}

export function emptyAssetService(): AssetService {
  return new AssetRegistry([])
}

export function createMemoryAssetCache(): AssetCache {
  return new InMemoryAssetCache()
}
