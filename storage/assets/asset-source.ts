import type { AssetDescription, AssetReference, LibraryItem } from '../../core'

export type { LibraryItem } from '../../core'

/**
 * A read seam over one place assets live (a pack, the user library, the project
 * folder, the content cache). Beyond identity and byte-reading, a source may
 * optionally list its library items and serve thumbnail bytes, supporting the
 * library browser and custom-import slices.
 */
export interface AssetSource {
  readonly id: string
  read(contentHash: string): Promise<Uint8Array | undefined>
  list?(): Promise<LibraryItem[]>
  readThumbnail?(contentHash: string): Promise<Uint8Array | undefined>
  /** What the asset is (model size, or texture image and tile size), or undefined if unknown. */
  describe?(contentHash: string): Promise<AssetDescription | undefined>
}

/** Re-exported for callers that build a source keyed off a reference's hash. */
export type { AssetReference }
