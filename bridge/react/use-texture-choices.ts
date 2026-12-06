import { useEffect, useState } from 'react'
import type { AssetService, TextureItem } from '../../session'
import { useAssetRegistry } from './asset-registry-context'

type RegistryListing = { registry: AssetService; textures: TextureItem[] }

/** The installed textures, or undefined until the listing resolves. */
export function useTextureChoices(): TextureItem[] | undefined {
  const registry = useAssetRegistry()
  const [listing, setListing] = useState<RegistryListing>()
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
