import { useEffect, useState } from 'react'
import type { AssetService, TextureItem } from '../../session'
import { useAssetRegistry } from './asset-registry-context'

export type TextureListing =
  | { status: 'loading' }
  | { status: 'ready'; items: TextureItem[] }
  | { status: 'failed' }

type RegistryListing = { registry: AssetService; listing: TextureListing }

/** The installed textures of the registry: loading until the listing settles, then ready or failed. */
export function useTextureListing(): TextureListing {
  const registry = useAssetRegistry()
  const [settled, setSettled] = useState<RegistryListing>()
  useEffect(() => {
    let cancelled = false
    const settle = (listing: TextureListing): void => {
      if (!cancelled) setSettled({ registry, listing })
    }
    registry.textures().then(
      (items) => settle({ status: 'ready', items }),
      () => settle({ status: 'failed' }),
    )
    return () => {
      cancelled = true
    }
  }, [registry])
  return settled?.registry === registry ? settled.listing : { status: 'loading' }
}
