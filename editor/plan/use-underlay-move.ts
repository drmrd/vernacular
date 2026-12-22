import { UNDERLAY_NODE_PREFIX, type Point, type SceneGraph } from '../../core'
import type { EditorSession } from '../../bridge'
import type { ToolId } from '../tools/active-tool-context'
import { hitTestUnderlay } from './hit-test-underlay'
import {
  beginUnderlayMoveDrag,
  endUnderlayMoveDrag,
  type UnderlayMoveDragState,
} from './underlay-move-drag'
import type { PlanDragHandlers } from './use-plan-drag'
import { useTransactionDrag, type DragStep } from './use-transaction-drag'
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

export type UnderlayMove = PlanDragHandlers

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
 * The select-tool underlay move-drag: a press on an already-selected underlay begins a rigid drag,
 * each step moves it in the session by the displacement from the press, and the release commits
 * the move as one undo step. Inert under any tool but `select`.
 */
export function useUnderlayMove(deps: UnderlayMoveDeps): UnderlayMove {
  const step = (drag: UnderlayMoveDragState, at: Point): DragStep<UnderlayMoveDragState> => {
    const floorId = moveFloorId(deps)
    const command = floorId && endUnderlayMoveDrag(drag, at, floorId).command
    return { held: drag, commands: command ? [command] : [] }
  }
  return useTransactionDrag<UnderlayMoveDragState>({
    session: deps.session,
    description: 'Move underlay',
    viewport: deps.viewport,
    scope: { tool: deps.tool, activeFloorId: deps.activeFloorId },
    grab: (press) => {
      const underlayId = deps.tool === 'select' ? grabbedUnderlayId(deps, press) : null
      return underlayId === null ? null : beginUnderlayMoveDrag(press, underlayId)
    },
    step,
  }).handlers
}
