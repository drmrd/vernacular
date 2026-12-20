import { moveFurniture, pointInPolygon, type FurnitureInstance, type Point } from '../../core'
import type { EditorSession } from '../../bridge'
import { furnitureSymbol } from './draw-furniture'
import { usePlanDrag, type PlanDragHandlers } from './use-plan-drag'
import type { Viewport } from './viewport'

interface FurnitureEditingDeps {
  session: EditorSession
  // The single editable furniture under the select tool, or null when none is.
  selectedFurniture: FurnitureInstance | null
  // The floor the move targets (the active floor); null before any floor is selected.
  activeFloorId: string | null
  viewport: Viewport
}

// The instance grabbed for the move and the world point the grab began at, so the
// release can translate the instance by the cursor's displacement.
interface FurnitureDrag {
  instance: FurnitureInstance
  grab: Point
}

// The instance's new center after the drag, or null when the cursor did not move
// (a bare click on the selected piece must not dispatch a no-op move command).
function movedPosition(drag: FurnitureDrag, world: Point): Point | null {
  const delta = { x: world.x - drag.grab.x, y: world.y - drag.grab.y }
  if (delta.x === 0 && delta.y === 0) {
    return null
  }
  return { x: drag.instance.position.x + delta.x, y: drag.instance.position.y + delta.y }
}

/**
 * The footprint drag of the single selected furniture under the select tool: a press
 * inside the footprint takes it, and release dispatches an undoable `moveFurniture`
 * translating the instance by the cursor's displacement from the grab point. No live
 * preview this slice.
 */
export function useFurnitureEditing(deps: FurnitureEditingDeps): PlanDragHandlers {
  const { session, selectedFurniture, activeFloorId, viewport } = deps
  return usePlanDrag<FurnitureDrag>({
    viewport,
    grab: (press) =>
      selectedFurniture && pointInPolygon(press, furnitureSymbol(selectedFurniture).corners)
        ? { instance: selectedFurniture, grab: press }
        : null,
    drop: (drag, at) => {
      const position = movedPosition(drag, at)
      if (activeFloorId !== null && position !== null) {
        session.dispatch(moveFurniture(activeFloorId, drag.instance.id, position))
      }
    },
  }).handlers
}
