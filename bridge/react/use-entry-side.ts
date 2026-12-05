import { shadedSide, type Side } from '../../core'

import { useEnvironmentSessionStore } from './environment-session-context'
import { useFrontDirection } from './use-front-direction'
import { useProjectSite } from './use-project-site'

/**
 * The side of the front the entry view turns toward, taken from the light the project opened in,
 * so moving the light afterwards does not swing the camera, even across a remount. The front is
 * read on every render, so a door added later turns the side with it.
 */
export function useEntrySide(): Side {
  const site = useProjectSite()
  const front = useFrontDirection()
  const store = useEnvironmentSessionStore()
  return shadedSide({ site, front, light: store.getOpeningEnvironment() })
}
