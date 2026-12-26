import { useCallback, type PointerEvent } from 'react'
import { placeOpening, type Point, type SceneGraph } from '../../core'
import type { EditorSession, SelectionStore } from '../../bridge'
import type { ToolId } from '../tools/active-tool-context'
import { catchDistanceMm } from './catch-distance'
import { ruleRefusal, type PlacementRefusal } from './overlay-announce'
import { eventToWorld } from './plan-pointer'
import { useOpeningTool } from './opening-tool-context'
import { openingAtTarget, placementOverlap, placeOpeningTarget } from './place-opening'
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

/** Where a placement reads the plan and what it changes. */
export interface PlacementPlan {
  readonly session: EditorSession
  readonly selection: SelectionStore
  readonly graph: SceneGraph
  /** How far from the point a wall may lie to take the opening, in millimeters. */
  readonly catchMm: number
}

/**
 * Places a new opening of the type on the wall near the point and selects it. Returns why nothing
 * was placed, or null when the opening stands; a refused placement leaves the selection as it was.
 * The pointer and the keyboard both place through here.
 */
export function placeOpeningNear(
  { session, selection, graph, catchMm }: PlacementPlan,
  point: Point,
  type: string,
): PlacementRefusal | null {
  const target = placeOpeningTarget(graph, point, catchMm)
  if (target === null) return 'no-host-wall'
  const project = session.getProject()
  const opening = openingAtTarget(project, target, type)
  const refusal =
    placementOverlap(project, target.floorId, opening) ??
    ruleRefusal(session.dispatch(placeOpening(target.floorId, opening)))
  if (refusal === null) selectPlacedOpening(selection, opening.id)
  return refusal
}

/**
 * The place-opening tool's pointer-down: place an opening of the active placement
 * type on the wall near the click, and select it. Inert under any other tool, so
 * the wall-drawing and select flows are untouched. A click that places nothing
 * reports why through the placement context, so the refusal reaches the overlay
 * instead of looking like a click that never registered. The decisions live in
 * `placeOpeningNear`; this hook only wires them.
 */
export function useOpeningPlacement(deps: OpeningPlacementDeps): OpeningPlacement {
  const { session, graph, tool, viewport, placementType, selection } = deps
  const { setPlacementRefusal } = useOpeningTool()
  const onPointerDown = useCallback(
    (event: PointerEvent<HTMLCanvasElement>) => {
      if (tool !== 'place-opening') {
        return
      }
      const plan = { session, selection, graph, catchMm: catchDistanceMm(viewport) }
      setPlacementRefusal(placeOpeningNear(plan, eventToWorld(event, viewport), placementType))
    },
    [session, graph, tool, viewport, placementType, selection, setPlacementRefusal],
  )

  return { onPointerDown }
}
