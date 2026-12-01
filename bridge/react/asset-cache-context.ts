import { createContext, createElement, useContext, type ReactElement, type ReactNode } from 'react'
import { createMemoryAssetCache, type AssetCache } from '../../session'

// A module-level no-op cache so useAssetCache() outside a provider returns a
// working in-memory cache rather than throwing (a bare PlanView render: a story
// or isolated test). The real cache is provided once at app boot. See ADR-0042.
const FALLBACK_CACHE = createMemoryAssetCache()

const AssetCacheContext = createContext<AssetCache>(FALLBACK_CACHE)

export interface AssetCacheProviderProps {
  assets: AssetCache
  children: ReactNode
}

export function AssetCacheProvider({ assets, children }: AssetCacheProviderProps): ReactElement {
  return createElement(AssetCacheContext.Provider, { value: assets }, children)
}

export function useAssetCache(): AssetCache {
  return useContext(AssetCacheContext)
}
