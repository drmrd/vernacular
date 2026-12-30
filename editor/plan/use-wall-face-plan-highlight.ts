import { useCallback, useRef, type PointerEvent } from 'react'
import { surfaceKey, type OutdoorFace, type SurfaceRef, type WallSceneNode } from '../../core'
import { useSurfaceSelection } from '../../bridge'
import type { ToolId } from '../tools/active-tool-context'
import { catchDistanceMm } from './catch-distance'
import { hitTestWallFace } from './hit-test-wall-face'
import { eventToWorld } from './plan-pointer'
import { type Viewport } from './viewport'
import { wallFaceSurfaceAt } from './wall-face-surface-at'

interface WallFacePlanHighlightDeps {
  // The single selected wall whose inspector finish section is showing, or null
  // when the selection is not exactly one wall (so there is no chip to echo onto).
  selectedWall: WallSceneNode | null
  /** The outdoor faces of the story that the wall stands on. */
  outdoorFaces: readonly OutdoorFace[]
  tool: ToolId
  viewport: Viewport
}

export interface WallFacePlanHighlight {
  onPointerMove: (event: PointerEvent<HTMLCanvasElement>) => void
  onPointerLeave: () => void
}

/** The highlight of the pointer, and the one that was there before it. */
interface PointerHighlight {
  own: SurfaceRef
  found: SurfaceRef | null
}

/**
 * The reverse half of the finish-chip live link (#343): while exactly one wall is
 * selected, hovering one of its faces on the plan highlights that face on the
 * transient highlight store, which the inspector reflects onto the matching chip.
 *
 * On a miss or on leaving the canvas it puts back the highlight that it found, which is
 * the face that the inspector shows. A highlight that something else set in the meantime
 * stays.
 */
export function useWallFacePlanHighlight(deps: WallFacePlanHighlightDeps): WallFacePlanHighlight {
  const surfaceSelection = useSurfaceSelection()
  const { selectedWall, outdoorFaces, tool, viewport } = deps
  const pointerHighlight = useRef<PointerHighlight | null>(null)

  const highlightFace = useCallback(
    (own: SurfaceRef) => {
      const current = surfaceSelection.getHighlightedSurface()
      const last = pointerHighlight.current
      const isOwn = last !== null && last.own === current
      // An equal ref would still make the canvas draw the whole plan again.
      if (isOwn && surfaceKey(last.own) === surfaceKey(own)) return
      const found = isOwn ? last.found : current
      pointerHighlight.current = { own, found }
      surfaceSelection.highlight(own)
    },
    [surfaceSelection],
  )

  const putBackFound = useCallback(() => {
    const last = pointerHighlight.current
    pointerHighlight.current = null
    if (last === null || last.own !== surfaceSelection.getHighlightedSurface()) return
    if (last.found === null) surfaceSelection.clearHighlight()
    else surfaceSelection.highlight(last.found)
  }, [surfaceSelection])

  const onPointerMove = useCallback(
    (event: PointerEvent<HTMLCanvasElement>) => {
      if (selectedWall === null || tool !== 'select' || event.buttons !== 0) {
        return
      }
      const world = eventToWorld(event, viewport)
      const hit = hitTestWallFace([selectedWall], world, catchDistanceMm(viewport))
      if (hit === null) putBackFound()
      else highlightFace(wallFaceSurfaceAt(hit, outdoorFaces))
    },
    [selectedWall, outdoorFaces, tool, viewport, highlightFace, putBackFound],
  )

  return { onPointerMove, onPointerLeave: putBackFound }
}
