import { useMemo, useSyncExternalStore } from 'react'
import { surfaceKey, type SurfaceRef } from '../../core'
import { useEditorSession, useHighlightedSurface, useSurfaceSelection } from '../../bridge'
import type { DrawPlanOptions } from './draw-plan'

/**
 * The active surface when it is a wall face, the only active surface the plan marks. Another kind
 * of surface reads as none, so a change to one does not draw the plan again.
 */
function useActiveWallFace(): SurfaceRef | null {
  const { subscribe, getActiveSurface } = useSurfaceSelection()
  return useSyncExternalStore(subscribe, () => {
    const active = getActiveSurface()
    return active?.kind === 'wall-face' ? active : null
  })
}

/**
 * The per-face treatment lookup plus the active wall face the plan renders as finish
 * strips and highlights. Memoized on the project paint and the active wall face so the
 * redraw re-runs exactly when either changes; the lookup closes over the current
 * paint record, so a paint dispatch (which replaces the record) shows up at once.
 */
export function useSurfacePaintLayer(): NonNullable<DrawPlanOptions['surfacePaint']> {
  const { paint } = useEditorSession().getProject()
  const activeSurface = useActiveWallFace()
  const highlightedSurface = useHighlightedSurface()
  return useMemo(
    () => ({
      treatmentForFace: (wallId: string, side: 'left' | 'right') =>
        paint?.[surfaceKey({ kind: 'wall-face', wallId, side })],
      activeSurface,
      highlightedSurface,
    }),
    [paint, activeSurface, highlightedSurface],
  )
}
