import { useMemo, useSyncExternalStore } from 'react'
import type { SurfaceRef } from '../../core'
import { useEditorSession, useHighlightedSurface, useSurfaceSelection } from '../../bridge'
import type { DrawPlanOptions } from './draw-plan'
import { wallFaceFinish, type StoryOutdoorFaces } from './wall-face-finish'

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
 * strips and highlights. The lookup closes over the current paint record, so a paint dispatch
 * (which replaces the record) shows up at once. It has a memo of its own, so a hover makes no
 * new lookup.
 */
export function useSurfacePaintLayer(
  outdoor: StoryOutdoorFaces | null,
): NonNullable<DrawPlanOptions['surfacePaint']> {
  const { paint } = useEditorSession().getProject()
  const activeSurface = useActiveWallFace()
  const highlightedSurface = useHighlightedSurface()
  const treatmentForFace = useMemo(() => wallFaceFinish(paint, outdoor), [paint, outdoor])
  return useMemo(
    () => ({ treatmentForFace, activeSurface, highlightedSurface }),
    [treatmentForFace, activeSurface, highlightedSurface],
  )
}
