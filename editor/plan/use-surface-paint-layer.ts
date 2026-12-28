import { useMemo, useSyncExternalStore } from 'react'
import type { SurfaceRef } from '../../core'
import { useEditorSession, useHighlightedSurface, useSurfaceSelection } from '../../bridge'
import type { DrawPlanOptions } from './draw-plan'
import { wallFaceFinish, type StoryOutdoorFaces } from './wall-face-finish'

/** The kinds of active surface that the plan marks. */
const MARKED_KINDS: ReadonlySet<SurfaceRef['kind']> = new Set([
  'wall-face',
  'story-exterior',
  'room-walls',
  'story-walls',
])

/**
 * The active surface when it is a wall face, the outside of a story, or the walls of a room or of
 * a story, the only active surfaces the plan marks. Another kind of surface reads as none, so a
 * change to one does not draw the plan again.
 */
function useActiveWallSurface(): SurfaceRef | null {
  const { subscribe, getActiveSurface } = useSurfaceSelection()
  return useSyncExternalStore(subscribe, () => {
    const active = getActiveSurface()
    return active !== null && MARKED_KINDS.has(active.kind) ? active : null
  })
}

/**
 * The per-face treatment lookup, the active surface, the highlighted face, and the faces of the
 * story that the plan renders as finish strips and marks. The lookup closes over the current paint
 * record, so a paint dispatch (which replaces the record) shows up at once. It has a memo of its
 * own, so a hover makes no new lookup.
 */
export function useSurfacePaintLayer(
  outdoor: StoryOutdoorFaces | null,
): NonNullable<DrawPlanOptions['surfacePaint']> {
  const { paint } = useEditorSession().getProject()
  const activeSurface = useActiveWallSurface()
  const highlightedSurface = useHighlightedSurface()
  const treatmentForFace = useMemo(() => wallFaceFinish(paint, outdoor), [paint, outdoor])
  return useMemo(
    () => ({ treatmentForFace, activeSurface, highlightedSurface, outdoor }),
    [treatmentForFace, activeSurface, highlightedSurface, outdoor],
  )
}
