import type { LibraryItem, UserAssetMeta } from '../../storage'

export type { UserAssetMeta }

export interface UserLibrary {
  put(bytes: Uint8Array, meta: UserAssetMeta): Promise<LibraryItem>
  /** Calls the listener with the content hash of each file once it is stored; returns the unsubscribe. */
  onAdded(listener: (contentHash: string) => void): () => void
}
