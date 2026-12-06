import { createContext, useContext, useSyncExternalStore } from 'react'
import type { EnvironmentState, ViewStyle } from '../../core'
import type { EnvironmentSessionStore } from '../environment/environment-session-store'

export const EnvironmentSessionContext = createContext<EnvironmentSessionStore | null>(null)

export function useEnvironmentSessionStore(): EnvironmentSessionStore {
  const store = useContext(EnvironmentSessionContext)
  if (store === null) {
    throw new Error('useEnvironmentSessionStore must be used within an EnvironmentSessionProvider')
  }
  return store
}

export function useEnvironmentSession(): {
  environment: EnvironmentState
  setEnvironment: (next: EnvironmentState) => void
} {
  const store = useEnvironmentSessionStore()
  const environment = useSyncExternalStore(store.subscribe, store.getEnvironment)
  return { environment, setEnvironment: store.setEnvironment }
}

const subscribeToNothing = () => () => {}

/**
 * The view style of the environment session. Where no provider wraps the caller it reads as
 * daylight, so a toolbar rendered without the provider keeps its toggles live.
 */
export function useViewStyle(): ViewStyle {
  const store = useContext(EnvironmentSessionContext)
  return useSyncExternalStore(
    store?.subscribe ?? subscribeToNothing,
    () => store?.getEnvironment().style ?? 'daylight',
  )
}

/** The view style a realistic-lighting flag selects: an absent or false flag is drafting. */
export function viewStyleFor(realistic: boolean | undefined): ViewStyle {
  return realistic === true ? 'daylight' : 'drafting'
}

/**
 * Whether the surface-edge overlay draws: drafting always draws it, and the other styles draw it
 * when the user has chosen it.
 */
export function edgeOverlayDrawn(style: ViewStyle, chosen: boolean): boolean {
  return style === 'drafting' || chosen
}
