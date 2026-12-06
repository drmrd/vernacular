import { useEffect, useState } from 'react'
import type { TextureItem } from '../../session'
import { useAssetRegistry } from './asset-registry-context'

export function useTextureChoices(): TextureItem[] {
  const registry = useAssetRegistry()
  const [textures, setTextures] = useState<TextureItem[]>([])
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
