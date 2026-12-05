import { DEFAULT_ENVIRONMENT_STATE, type EnvironmentState } from '../../core'

export interface EnvironmentSessionStore {
  subscribe(listener: () => void): () => void
  getEnvironment(): EnvironmentState
  getOpeningEnvironment(): EnvironmentState
  setEnvironment(next: EnvironmentState): void
}

/**
 * Creates the session store of the environment. `openingState` is the state it
 * opens with, which `getOpeningEnvironment` keeps returning: the opening conditions of the
 * project, or the default state when none is given.
 */
export function createEnvironmentSessionStore(
  openingState: EnvironmentState = DEFAULT_ENVIRONMENT_STATE,
): EnvironmentSessionStore {
  let environment: EnvironmentState = openingState
  const listeners = new Set<() => void>()

  const notify = (): void => {
    for (const listener of listeners) {
      listener()
    }
  }

  return {
    getEnvironment: () => environment,
    getOpeningEnvironment: () => openingState,
    setEnvironment: (next) => {
      environment = next
      notify()
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}
