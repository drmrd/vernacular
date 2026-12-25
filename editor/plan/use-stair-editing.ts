import type { Point, StairSceneNode } from '../../core'
import type { EditorSession } from '../../bridge'
import { stairMoveCommand } from './move-stair'
import { isClickTarget, type ClickTargetAt } from './plan-click-target'
import type { PlanDragHandlers } from './use-plan-drag'
import type { PlanSelection } from './use-plan-selection'
import { useTransactionDrag, type DragScope, type DragStep } from './use-transaction-drag'
import type { Viewport } from './viewport'

const DESCRIPTION = 'Move stair'

interface StairEditingDeps {
  session: EditorSession
  // The single editable stair under the select tool, or null when none is.
  selectedStair: StairSceneNode | null
  /** The element that a click at a point selects. */
  clickTargetAt: ClickTargetAt
  /** Acts on a press that is released before it becomes a drag. */
  clickAt?: PlanSelection['clickAt']
  viewport: Viewport
  /** A change of the tool or of the active floor discards a drag in progress. */
  scope: DragScope
}

// The stair grabbed for the move and the world point the grab began at, so each
// step can translate the run by the cursor's displacement.
interface StairDrag {
  stair: StairSceneNode
  grab: Point
}

function stairStep(drag: StairDrag, at: Point): DragStep<StairDrag> {
  const command = stairMoveCommand(drag.stair, drag.grab, at)
  return { held: drag, commands: command ? [command] : [] }
}

/**
 * The footprint drag of the single selected stair under the select tool: a press takes it when a
 * click there would select it, each step moves the run in the session by the cursor's displacement
 * from the grab point, and the release commits the move as one undo step.
 */
export function useStairEditing(deps: StairEditingDeps): PlanDragHandlers {
  const { session, selectedStair, clickTargetAt, clickAt, viewport, scope } = deps
  return useTransactionDrag<StairDrag>({
    session,
    description: DESCRIPTION,
    viewport,
    scope,
    grab: (press) =>
      selectedStair && isClickTarget(clickTargetAt, selectedStair.element, press)
        ? { stair: selectedStair, grab: press }
        : null,
    step: stairStep,
    click: clickAt,
  }).handlers
}
