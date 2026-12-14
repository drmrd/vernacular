import { createContext, useContext, type Provider } from 'react'
import { BUILTIN_ELEMENT_EDITORS } from './builtin-editors'
import type { ElementEditorRegistry } from './element-editor'

const ElementEditorsContext = createContext<ElementEditorRegistry>(BUILTIN_ELEMENT_EDITORS)

export const ElementEditorsProvider: Provider<ElementEditorRegistry> =
  ElementEditorsContext.Provider

/** The editor registry. The built-in registry when no provider is mounted. */
export function useElementEditors(): ElementEditorRegistry {
  return useContext(ElementEditorsContext)
}
