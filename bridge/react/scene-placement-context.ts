import { createContext, createElement, useContext, type ReactElement, type ReactNode } from 'react'
import type { ScenePlacementStore } from '../scene-placement/scene-placement-store'

const ScenePlacementContext = createContext<ScenePlacementStore | null>(null)

export function ScenePlacementProvider({
  store,
  children,
}: {
  store: ScenePlacementStore
  children: ReactNode
}): ReactElement {
  return createElement(ScenePlacementContext.Provider, { value: store }, children)
}

/** Null when no provider is mounted, as in the harness. */
export function useScenePlacementStore(): ScenePlacementStore | null {
  return useContext(ScenePlacementContext)
}
