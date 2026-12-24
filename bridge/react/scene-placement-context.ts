import {
  createContext,
  createElement,
  useContext,
  useSyncExternalStore,
  type ReactElement,
  type ReactNode,
} from 'react'
import type { ScenePlacement, ScenePlacementStore } from '../scene-placement/scene-placement-store'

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

const NO_SUBSCRIPTION = () => () => {}

/** The placement the editor holds now, or null when none is held or no provider is mounted. */
export function useHeldScenePlacement(): ScenePlacement | null {
  const store = useScenePlacementStore()
  return useSyncExternalStore(store?.subscribe ?? NO_SUBSCRIPTION, () => store?.get() ?? null)
}
