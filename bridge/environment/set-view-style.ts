import type { ViewStyle } from '../../core'
import type { EnvironmentSessionStore } from './environment-session-store'

/** Writes the view style into the environment, leaving every other condition as it was. */
export function setViewStyle(store: EnvironmentSessionStore, style: ViewStyle): void {
  const current = store.getEnvironment()
  if (current.style !== style) store.setEnvironment({ ...current, style })
}
