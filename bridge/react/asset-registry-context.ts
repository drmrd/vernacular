import { createContext, createElement, useContext, type ReactElement, type ReactNode } from 'react'
import { emptyAssetService, type AssetService } from '../../session'

// A module-level empty registry so useAssetRegistry() outside a provider returns a
// working (empty) registry rather than throwing. The real registry is provided once
// at app boot.
const FALLBACK_REGISTRY = emptyAssetService()

const AssetRegistryContext = createContext<AssetService>(FALLBACK_REGISTRY)

export interface AssetRegistryProviderProps {
  registry: AssetService
  children: ReactNode
}

export function AssetRegistryProvider({
  registry,
  children,
}: AssetRegistryProviderProps): ReactElement {
  return createElement(AssetRegistryContext.Provider, { value: registry }, children)
}

export function useAssetRegistry(): AssetService {
  return useContext(AssetRegistryContext)
}
