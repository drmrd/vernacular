import { useCallback } from 'react'
import { translatableElements, type Point, type SceneGraph, type UnitPreferences } from '../../core'
import { useSelection, type EditorSession } from '../../bridge'
import { useElementEditors } from '../elements/element-editors-context'
import type { ToolId } from '../tools/active-tool-context'
import type { DragReadout } from './drag-readout'
import type { PreviewSegment } from './draw-plan'
import { useElementKinds } from './element-kinds-context'
import {
  beginMoveDrag,
  endMoveDrag,
  moveDragGhost,
  moveDragReadout,
  moveDragReadoutPoint,
  type MoveDragState,
} from './move-drag'
import { moveSnapPoint, selectionGrabGhost } from './selection-move-rules'
import { useOptionalSnapPreferences } from './snap-preferences-context'
import { usePlanDrag, type PlanDragHandlers } from './use-plan-drag'
import type { Viewport } from './viewport'

interface SelectionMoveDeps {
  session: EditorSession
  graph: SceneGraph
  selectedIds: ReadonlySet<string>
  tool: ToolId
  viewport: Viewport
  /** Nodes that are not drawn and so cannot be hit. */
  hiddenNodeIds: ReadonlySet<string>
  preferences: UnitPreferences
}

export interface SelectionMove extends PlanDragHandlers {
  // The translated ghost of the dragged selection, or empty when no drag is active.
  ghost: readonly PreviewSegment[]
  // The displacement readout pill anchored at the pointer during a move-drag, or
  // undefined when no drag is active.
  readout: DragReadout | undefined
}

interface SelectionDrag {
  state: MoveDragState
  ghost: readonly PreviewSegment[]
  readout: DragReadout | undefined
}

const NO_GHOST: readonly PreviewSegment[] = []

/**
 * The snap resolver the move-drag anchors on: it snaps a proposed world point to the
 * nearest target, with the dragged selection filtered out so the move never snaps to
 * its own pre-move position. No origin is passed, which leaves the directional snaps
 * (angle, perpendicular, parallel) off, since a translation has no draw-origin.
 */
function useMoveSnapResolver(deps: SelectionMoveDeps): (point: Point) => Point {
  const snapPreferences = useOptionalSnapPreferences()
  return useCallback(
    (point: Point): Point =>
      moveSnapPoint(
        {
          walls: deps.graph.walls,
          selectedIds: deps.selectedIds,
          viewport: deps.viewport,
          preferences: snapPreferences,
        },
        point,
      ),
    [deps.graph, deps.selectedIds, deps.viewport, snapPreferences],
  )
}

/** What a press on the selection takes: a ghost of it in place, or null off the selection. */
function useGrabSelection(deps: SelectionMoveDeps): (press: Point) => SelectionDrag | null {
  const { graph, hiddenNodeIds, selectedIds, tool, preferences } = deps
  const kinds = useElementKinds()
  const editors = useElementEditors()
  return (press) => {
    if (tool !== 'select') {
      return null
    }
    const scene = { graph, kinds, editors, hiddenNodeIds }
    const ghost = selectionGrabGhost(scene, selectedIds, press)
    if (ghost === null) {
      return null
    }
    const state = beginMoveDrag(press, ghost)
    return { state, ghost, readout: moveDragReadout(state, press, preferences) }
  }
}

/**
 * The select-tool move-drag: a press on a selected entity begins a rigid drag of the whole
 * selection, a move updates the live ghost, and the release commits a `translateElements` of the
 * elements that can move. It sits beneath the endpoint and opening drags and above the marquee.
 * Inert under any tool but `select`.
 */
export function useSelectionMove(deps: SelectionMoveDeps): SelectionMove {
  const { session, viewport, preferences } = deps
  const snap = useMoveSnapResolver(deps)
  const kinds = useElementKinds()
  const selection = useSelection()
  const { held, handlers } = usePlanDrag<SelectionDrag>({
    viewport,
    grab: useGrabSelection(deps),
    // The readout measures from the grab origin to the snapped point, so the chip shows
    // the snapped displacement the ghost and the commit use, not the raw cursor distance.
    move: ({ state }, at) => ({
      state,
      ghost: moveDragGhost(state, at, snap),
      readout: moveDragReadout(state, moveDragReadoutPoint(state, at, snap), preferences),
    }),
    drop: ({ state }, at) => {
      const elements = translatableElements(kinds, selection.getSelectedElements())
      const { command } = endMoveDrag(state, at, { elements, snap })
      if (command) {
        session.dispatch(command)
      }
    },
  })
  return { ghost: held?.ghost ?? NO_GHOST, readout: held?.readout, ...handlers }
}
