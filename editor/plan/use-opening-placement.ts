import { useCallback, type PointerEvent } from 'react'
import { createOpening, placeOpening, type SceneGraph } from '../../core'
import type { EditorSession, SelectionStore } from '../../bridge'
import type { ToolId } from '../tools/active-tool-context'
import { eventToWorld } from './plan-pointer'
import { DEFAULT_HIT_TOLERANCE_MM } from './hit-test'
import { useOpeningTool } from './opening-tool-context'
import { placementOverlap, placeOpeningTarget } from './place-opening'
import { selectPlacedOpening } from './select-placed-entity'
import type { Viewport } from './viewport'

interface OpeningPlacementDeps {
  session: EditorSession
  graph: SceneGraph
  tool: ToolId
  viewport: Viewport
  /** The element-type id placed on the next click. */
  placementType: string
  selection: SelectionStore
}

export interface OpeningPlacement {
  onPointerDown: (event: PointerEvent<HTMLCanvasElement>) => void
}

/**
 * The place-opening tool's pointer-down: hit-test the click against the nearest
 * wall within tolerance and, on a hit, dispatch a `placeOpening` for a freshly
 * created opening of the active placement type hosted by that wall, selecting
 * the new opening. Inert under any other tool, so the wall-drawing and select
 * flows are untouched. A click that places nothing reports why through the
 * placement context, so the refusal reaches the overlay instead of looking
 * like a click that never registered. The decisions live in the pure modules
 * (`placeOpeningTarget`, `createOpening`, `placementOverlap`); this hook
 * only wires them.
 */
export function useOpeningPlacement(deps: OpeningPlacementDeps): OpeningPlacement {
  const { session, graph, tool, viewport, placementType, selection } = deps
  const { setPlacementRefusal } = useOpeningTool()
  const onPointerDown = useCallback(
    (event: PointerEvent<HTMLCanvasElement>) => {
      if (tool !== 'place-opening') {
        return
      }
      const world = eventToWorld(event, viewport)
      const target = placeOpeningTarget(graph, world, DEFAULT_HIT_TOLERANCE_MM)
      if (target === null) {
        setPlacementRefusal('no-host-wall')
        return
      }
      const opening = createOpening({
        type: placementType,
        hostWallId: target.hostWallId,
        position: target.position,
      })
      const overlap = placementOverlap(session.getProject(), target.floorId, opening)
      if (overlap !== null) {
        setPlacementRefusal(overlap)
        return
      }
      setPlacementRefusal(null)
      session.dispatch(placeOpening(target.floorId, opening))
      selectPlacedOpening(selection, opening.id)
    },
    [session, graph, tool, viewport, placementType, selection, setPlacementRefusal],
  )

  return { onPointerDown }
}
