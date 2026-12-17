import { createContext, createElement, useContext, type ReactElement, type ReactNode } from 'react'
import { BUILTIN_TOOLS } from './builtin-tools'
import type { ToolRegistry } from './tool-entry'

const ToolRegistryContext = createContext<ToolRegistry>(BUILTIN_TOOLS)

export function ToolRegistryProvider(props: {
  registry: ToolRegistry
  children: ReactNode
}): ReactElement {
  return createElement(ToolRegistryContext.Provider, { value: props.registry }, props.children)
}

/** The tool registry. The built-in registry when no provider is mounted. */
export function useToolRegistry(): ToolRegistry {
  return useContext(ToolRegistryContext)
}
