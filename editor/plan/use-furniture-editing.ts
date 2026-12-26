import { FURNITURE_KIND_ID, moveFurniture, type FurnitureInstance, type Point } from '../../core'
import type { EditorSession } from '../../bridge'
import type { ToolId } from '../tools/active-tool-context'
import { isClickTarget, type ClickTargetAt } from './plan-click-target'
import type { PlanDragHandlers } from './use-plan-drag'
import type { PlanSelection } from './use-plan-selection'
import { useTransactionDrag, type DragStep } from './use-transaction-drag'
import type { Viewport } from './viewport'

const DESCRIPTION = 'Move furniture'

interface FurnitureEditingDeps {
  session: EditorSession
  // The single editable furniture under the select tool, or null when none is.
  selectedFurniture: FurnitureInstance | null
  /** The element that a click at a point selects. */
  clickTargetAt: ClickTargetAt
  /** Acts on a press that is released before it becomes a drag. */
  clickAt?: PlanSelection['clickAt']
  // The floor the move targets (the active floor); null before any floor is selected.
  activeFloorId: string | null
  /** A change of the tool, or of the active floor, discards a drag in progress. */
  tool: ToolId
  viewport: Viewport
}

// The instance grabbed for the move and the world point the grab began at, so each
// step can translate the instance by the cursor's displacement.
interface FurnitureDrag {
  instance: FurnitureInstance
  grab: Point
}

// The instance's new center at this step, or null when the cursor is back at the grab
// point, so a drag out and back records no undo step.
function movedPosition(drag: FurnitureDrag, world: Point): Point | null {
  const delta = { x: world.x - drag.grab.x, y: world.y - drag.grab.y }
  if (delta.x === 0 && delta.y === 0) {
    return null
  }
  return { x: drag.instance.position.x + delta.x, y: drag.instance.position.y + delta.y }
}

/**
 * The footprint drag of the single selected furniture under the select tool: a press takes it
 * when a click there would select it, each step moves the instance in the session by the cursor's
 * displacement from the grab point, and the release commits the move as one undo step.
 */
export function useFurnitureEditing(deps: FurnitureEditingDeps): PlanDragHandlers {
  const { session, selectedFurniture, clickTargetAt, activeFloorId, tool, viewport } = deps
  const step = (drag: FurnitureDrag, at: Point): DragStep<FurnitureDrag> => {
    const position = movedPosition(drag, at)
    const moved = activeFloorId !== null && position !== null
    return {
      held: drag,
      commands: moved ? [moveFurniture(activeFloorId, drag.instance.id, position)] : [],
    }
  }
  return useTransactionDrag<FurnitureDrag>({
    session,
    description: DESCRIPTION,
    viewport,
    scope: { tool, activeFloorId },
    grab: (press) =>
      selectedFurniture &&
      isClickTarget(clickTargetAt, { kind: FURNITURE_KIND_ID, id: selectedFurniture.id }, press)
        ? { instance: selectedFurniture, grab: press }
        : null,
    step,
    click: deps.clickAt,
  }).handlers
}
