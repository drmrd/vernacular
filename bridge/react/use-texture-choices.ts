import type { TextureItem } from '../../session'
import { useTextureListing } from './use-texture-listing'

/** The installed textures, or undefined until the listing resolves. */
export function useTextureChoices(): TextureItem[] | undefined {
  const listing = useTextureListing()
  return listing.status === 'ready' ? listing.items : undefined
}
