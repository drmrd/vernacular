import { useEffect, useState } from 'react'
import type { TextureItem } from '../../session'
import { useAssetRegistry } from './asset-registry-context'

/** The installed textures, or undefined until the listing resolves. */
export function useTextureChoices(): TextureItem[] | undefined {
  const registry = useAssetRegistry()
  const [textures, setTextures] = useState<TextureItem[] | undefined>(undefined)
  useEffect(() => {
    let cancelled = false
    void registry.textures().then((listed) => {
      if (!cancelled) {
        setTextures(listed)
      }
    })
    return () => {
      cancelled = true
    }
  }, [registry])
  return textures
}
