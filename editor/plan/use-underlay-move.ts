import { UNDERLAY_NODE_PREFIX, type Point, type SceneGraph } from '../../core'
import type { EditorSession } from '../../bridge'
import type { ToolId } from '../tools/active-tool-context'
import type { DrawableUnderlay } from './draw-underlay'
import { hitTestUnderlay } from './hit-test-underlay'
import {
  beginUnderlayMoveDrag,
  endUnderlayMoveDrag,
  IDLE_UNDERLAY_MOVE_DRAG,
  previewUnderlayMoveDrag,
  updateUnderlayMoveDrag,
  type UnderlayMoveDragState,
} from './underlay-move-drag'
import { usePlanDrag, type PlanDragHandlers } from './use-plan-drag'
import type { Viewport } from './viewport'

interface UnderlayMoveDeps {
  session: EditorSession
  graph: SceneGraph
  selectedIds: ReadonlySet<string>
  tool: ToolId
  viewport: Viewport
  // The floor a move commits to (the active floor); null before any floor is selected.
  activeFloorId: string | null
}

export interface UnderlayMove extends PlanDragHandlers {
  previewUnderlays: (underlays: readonly DrawableUnderlay[]) => readonly DrawableUnderlay[]
}

// The floor a move commits to: the active floor, falling back to the first floor
// when none is active yet (mirrors the selection move-drag).
function moveFloorId(deps: UnderlayMoveDeps): string | undefined {
  return deps.activeFloorId ?? deps.session.getProject().floors[0]?.id
}

// The model id of the selected underlay under the pointer, or null. A press only
// grabs an underlay that is already selected, so a click selects before a drag moves.
function grabbedUnderlayId(deps: UnderlayMoveDeps, world: Point): string | null {
  const nodeId = hitTestUnderlay(deps.graph.underlays, world)
  if (nodeId === null || !deps.selectedIds.has(nodeId)) {
    return null
  }
  return nodeId.slice(UNDERLAY_NODE_PREFIX.length)
}

/**
 * The select-tool underlay move-drag: a press on an already-selected underlay
 * begins a rigid drag, and the release commits a single `moveUnderlay` (one
 * undoable command). Each pointer move updates a live preview that
 * `previewUnderlays` paints, and the end of the drag clears it. Inert under any
 * tool but `select`.
 */
export function useUnderlayMove(deps: UnderlayMoveDeps): UnderlayMove {
  const { held, handlers } = usePlanDrag<UnderlayMoveDragState>({
    viewport: deps.viewport,
    grab: (press) => {
      const underlayId = deps.tool === 'select' ? grabbedUnderlayId(deps, press) : null
      return underlayId === null ? null : beginUnderlayMoveDrag(press, underlayId)
    },
    move: updateUnderlayMoveDrag,
    drop: (drag, at) => {
      const floorId = moveFloorId(deps)
      const command = floorId && endUnderlayMoveDrag(drag, at, floorId).command
      if (command) {
        deps.session.dispatch(command)
      }
    },
  })
  const drag = held ?? IDLE_UNDERLAY_MOVE_DRAG
  return { previewUnderlays: (underlays) => previewUnderlayMoveDrag(underlays, drag), ...handlers }
}
