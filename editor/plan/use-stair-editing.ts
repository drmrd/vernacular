import { pointInPolygon, stairFootprintCorners, type Point, type StairSceneNode } from '../../core'
import type { EditorSession } from '../../bridge'
import { stairMoveCommand } from './move-stair'
import { usePlanDrag, type PlanDragHandlers } from './use-plan-drag'
import type { Viewport } from './viewport'

interface StairEditingDeps {
  session: EditorSession
  // The single editable stair under the select tool, or null when none is.
  selectedStair: StairSceneNode | null
  viewport: Viewport
}

// The stair grabbed for the move and the world point the grab began at, so the
// release can translate the run by the cursor's displacement.
interface StairDrag {
  stair: StairSceneNode
  grab: Point
}

/**
 * The footprint drag of the single selected stair under the select tool: a press inside
 * the footprint takes it, and release dispatches an undoable `moveStair` translating the
 * run by the cursor's displacement from the grab point. No live preview, matching the
 * furniture drag.
 */
export function useStairEditing(deps: StairEditingDeps): PlanDragHandlers {
  const { session, selectedStair, viewport } = deps
  return usePlanDrag<StairDrag>({
    viewport,
    grab: (press) =>
      selectedStair && pointInPolygon(press, stairFootprintCorners(selectedStair))
        ? { stair: selectedStair, grab: press }
        : null,
    drop: ({ stair, grab }, at) => {
      const command = stairMoveCommand(stair, grab, at)
      if (command !== null) {
        session.dispatch(command)
      }
    },
  }).handlers
}
