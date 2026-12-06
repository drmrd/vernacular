import { useEffect, useState } from 'react'

import { useAssetRegistry } from '../../bridge/react/asset-registry-context'
import type { TextureItem } from '../../session'

export type TextureListing =
  | { status: 'loading' }
  | { status: 'ready'; items: TextureItem[] }
  | { status: 'failed' }

export function useTextureListing(): TextureListing {
  const registry = useAssetRegistry()
  const [listing, setListing] = useState<TextureListing>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false
    setListing({ status: 'loading' })
    registry.textures().then(
      (items) => {
        if (!cancelled) setListing({ status: 'ready', items })
      },
      () => {
        if (!cancelled) setListing({ status: 'failed' })
      },
    )
    return () => {
      cancelled = true
    }
  }, [registry])

  return listing
}
