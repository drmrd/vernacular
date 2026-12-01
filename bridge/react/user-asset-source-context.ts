import { createContext, createElement, useContext, type ReactElement, type ReactNode } from 'react'
import type { UserLibrary } from '../../session'

// Null until app boot provides the real user library source. The import action
// no-ops while it is absent, so a bare render (a story or isolated test) does
// not throw.
const UserAssetSourceContext = createContext<UserLibrary | null>(null)

export interface UserAssetSourceProviderProps {
  source: UserLibrary
  children: ReactNode
}

export function UserAssetSourceProvider({
  source,
  children,
}: UserAssetSourceProviderProps): ReactElement {
  return createElement(UserAssetSourceContext.Provider, { value: source }, children)
}

export function useUserAssetSource(): UserLibrary | null {
  return useContext(UserAssetSourceContext)
}
