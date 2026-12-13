import { createContext, useContext, type Provider } from 'react'
import { BUILTIN_ELEMENT_KINDS, type ElementKindRegistry } from '../../core'

const ElementKindsContext = createContext<ElementKindRegistry>(BUILTIN_ELEMENT_KINDS)

export const ElementKindsProvider: Provider<ElementKindRegistry> = ElementKindsContext.Provider

/** The registry of the editor. The built-in registry when no provider is mounted. */
export function useElementKinds(): ElementKindRegistry {
  return useContext(ElementKindsContext)
}
