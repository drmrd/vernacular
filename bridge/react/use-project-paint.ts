import { useSyncExternalStore } from 'react'

import type { SurfaceTreatment } from '../../core'
import { useEditorSession } from './editor-session-context'

const EMPTY_PAINT: Record<string, SurfaceTreatment> = {}

/**
 * Subscribes the caller to `project.paint` on the editor session, so it re-renders
 * whenever paint is dispatched or undone. An unpainted project yields a stable empty
 * record, so the external-store snapshot does not churn.
 */
export function useProjectPaint(): Record<string, SurfaceTreatment> {
  const session = useEditorSession()
  return useSyncExternalStore(session.subscribe, () => session.getProject().paint ?? EMPTY_PAINT)
}
