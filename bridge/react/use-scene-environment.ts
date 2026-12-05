import type { EnvironmentState } from '../../core'
import { useEnvironmentSession } from './environment-session-context'

/**
 * The grouped result of useSceneEnvironment, so the toolbar and canvas wiring can take the
 * whole environment state as one prop instead of re-listing each field.
 */
export interface SceneEnvironmentState {
  environment: EnvironmentState
  setEnvironment: (next: EnvironmentState) => void
}

/**
 * The environment inputs the toolbar and canvas share: the shared environment session (view
 * style, observation instant, cloud cover, color check) that the tool rail and this view both
 * read and write. Grouped so both consumers take it as one prop, the same way the navigation
 * state travels.
 */
export function useSceneEnvironment(): SceneEnvironmentState {
  const { environment, setEnvironment } = useEnvironmentSession()
  return { environment, setEnvironment }
}
