import { useSyncExternalStore } from 'react'

import type { FinishRegion } from '../../core'
import { useEditorSession } from './editor-session-context'

const NO_FINISH_REGIONS: readonly FinishRegion[] = []

/** The regions of the project, and the same empty list each time while it has none. */
export function useProjectFinishRegions(): readonly FinishRegion[] {
  const session = useEditorSession()
  return useSyncExternalStore(
    session.subscribe,
    () => session.getProject().finishRegions ?? NO_FINISH_REGIONS,
  )
}
