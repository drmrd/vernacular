import { useState } from 'react'

import { shadedSide, type Side } from '../../core'

import { useEnvironmentSessionStore } from './environment-session-context'
import { useFrontDirection } from './use-front-direction'
import { useProjectSite } from './use-project-site'

/**
 * The side of the front the entry view turns toward, chosen once from the light the project
 * opened in, so moving the light afterwards does not swing the first camera.
 */
export function useEntrySide(): Side {
  const site = useProjectSite()
  const front = useFrontDirection()
  const store = useEnvironmentSessionStore()
  const [side] = useState(() => shadedSide({ site, front, light: store.getEnvironment() }))
  return side
}
