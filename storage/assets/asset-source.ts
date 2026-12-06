import type { AssetDescription, AssetReference, LibraryItem, TextureMediaType } from '../../core'

export type { LibraryItem } from '../../core'

/** A texture a pack offers for painting a surface, with the size one tile covers. */
export interface TextureItem {
  reference: AssetReference
  name: string
  categories: string[]
  tileSize: { width: number; height: number }
  eras: string[]
  styles?: string[]
  license: string
  attribution: string
  mediaType: TextureMediaType
  /** Present only when the manifest entry declares a thumbnail. Same scope, the asset's hash. */
  thumbnail?: AssetReference
}

/**
 * A read seam over one place assets live (a pack, the user library, the project
 * folder, the content cache). Beyond identity and byte-reading, a source may
 * optionally list its library items and serve thumbnail bytes, supporting the
 * library browser and custom-import slices.
 */
export interface AssetSource {
  readonly id: string
  /** Where the source reads from, when that is known before `id` is (a pack whose manifest has not loaded). */
  readonly location?: string | undefined
  read(contentHash: string): Promise<Uint8Array | undefined>
  list?(): Promise<LibraryItem[]>
  textures?(): Promise<TextureItem[]>
  readThumbnail?(contentHash: string): Promise<Uint8Array | undefined>
  /** What the asset is (model size, or texture image and tile size), or undefined if unknown. */
  describe?(contentHash: string): Promise<AssetDescription | undefined>
}

/** Re-exported for callers that build a source keyed off a reference's hash. */
export type { AssetReference }
