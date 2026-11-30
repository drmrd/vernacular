import type { LibraryItem, UserAssetMeta } from '../../storage'

export type { UserAssetMeta }

export interface UserLibrary {
  put(bytes: Uint8Array, meta: UserAssetMeta): Promise<LibraryItem>
}
