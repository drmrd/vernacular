import { useEffect, useState } from 'react'
import type { TextureItem } from '../../session'
import { useAssetRegistry } from './asset-registry-context'

/** The installed textures, or undefined until the listing resolves. */
export function useTextureChoices(): TextureItem[] | undefined {
  const registry = useAssetRegistry()
  const [listing, setListing] = useState<{ registry: typeof registry; textures: TextureItem[] }>()
  useEffect(() => {
    let cancelled = false
    void registry.textures().then((listed) => {
      if (!cancelled) {
        setListing({ registry, textures: listed })
      }
    })
    return () => {
      cancelled = true
    }
  }, [registry])
  return listing?.registry === registry ? listing.textures : undefined
}
