import { useCallback } from 'react'
import {
  translatableElements,
  type Point,
  type ProjectCommand,
  type SceneGraph,
  type UnitPreferences,
} from '../../core'
import { useSelection, type EditorSession } from '../../bridge'
import { useElementEditors } from '../elements/element-editors-context'
import type { ToolId } from '../tools/active-tool-context'
import { catchDistanceMm } from './catch-distance'
import type { EditLayer } from '../tools/edit-layer-context'
import type { DragReadout } from './drag-readout'
import type { PreviewSegment } from './draw-plan'
import { isOnLayer } from './edit-layer-scope'
import { useElementKinds } from './element-kinds-context'
import {
  beginMoveDrag,
  moveDragCommand,
  moveDragReadout,
  moveDragReadoutPoint,
  type MoveDragCommit,
  type MoveDragState,
} from './move-drag'
import { moveSnapPoint, selectionGrabGhost } from './selection-move-rules'
import { useOptionalSnapPreferences } from './snap-preferences-context'
import { useDragRefusal } from './use-drag-refusal'
import type { PlanDragHandlers } from './use-plan-drag'
import type { PlanSelection } from './use-plan-selection'
import { useTransactionDrag, type DragStep } from './use-transaction-drag'
import type { Viewport } from './viewport'

interface SelectionMoveDeps {
  session: EditorSession
  graph: SceneGraph
  /** The active edit layer, which holds the selected elements of the other layers in place. */
  layer: EditLayer
  selectedIds: ReadonlySet<string>
  tool: ToolId
  viewport: Viewport
  /** Nodes that are not drawn and so cannot be hit. */
  hiddenNodeIds: ReadonlySet<string>
  preferences: UnitPreferences
  /** A change of the active floor discards a move in progress. */
  activeFloorId: string | null
  /** Acts on a press that is released before it becomes a drag. */
  clickAt?: PlanSelection['clickAt']
}

export interface SelectionMove extends PlanDragHandlers {
  // The outline of the selection where the press took it, until the pointer moves it, or empty
  // when no drag is active. A moved selection shows in the session's document instead.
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
  const { graph, hiddenNodeIds, selectedIds, tool, viewport, preferences } = deps
  const kinds = useElementKinds()
  const editors = useElementEditors()
  return (press) => {
    if (tool !== 'select') {
      return null
    }
    const scene = { graph, kinds, editors, hiddenNodeIds }
    const ghost = selectionGrabGhost(scene, selectedIds, {
      world: press,
      catchMm: catchDistanceMm(viewport),
    })
    if (ghost === null) {
      return null
    }
    const state = beginMoveDrag(press, ghost)
    return { state, ghost, readout: moveDragReadout(state, press, preferences) }
  }
}

/** The commands that move the selection with the pointer at this point: none when nothing moves. */
function moveCommands(
  state: MoveDragState,
  at: Point,
  commit: MoveDragCommit,
): readonly ProjectCommand[] {
  const command = moveDragCommand(state, at, commit)
  return command ? [command] : []
}

/**
 * The select-tool move-drag: a press on a selected entity begins a rigid drag of the selected
 * elements on the active edit layer, a move shows a `translateElements` of those that can move in
 * the session, and the release commits it as one undo step. A step that a rule refuses says why
 * over the plan. It sits beneath the endpoint and opening drags and above the marquee. Inert under
 * any tool but `select`.
 */
export function useSelectionMove(deps: SelectionMoveDeps): SelectionMove {
  const { layer, viewport, preferences } = deps
  const snap = useMoveSnapResolver(deps)
  const kinds = useElementKinds()
  const selection = useSelection()
  // The readout measures from the grab origin to the snapped point, so the chip shows the snapped
  // displacement the move uses, not the raw cursor distance.
  const step = ({ state }: SelectionDrag, at: Point): DragStep<SelectionDrag> => {
    const onLayer = selection.getSelectedElements().filter(({ kind }) => isOnLayer(kind, layer))
    const elements = translatableElements(kinds, onLayer)
    return {
      held: {
        state,
        ghost: NO_GHOST,
        readout: moveDragReadout(state, moveDragReadoutPoint(state, at, snap), preferences),
      },
      commands: moveCommands(state, at, { elements, snap }),
    }
  }
  const { held, handlers } = useTransactionDrag<SelectionDrag>({
    session: deps.session,
    description: 'Move',
    viewport,
    scope: { tool: deps.tool, activeFloorId: deps.activeFloorId },
    grab: useGrabSelection(deps),
    step,
    click: deps.clickAt,
    ...useDragRefusal(),
  })
  return { ghost: held?.ghost ?? NO_GHOST, readout: held?.readout, ...handlers }
}
