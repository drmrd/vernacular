import {
  clampOpeningMove,
  drawnBays,
  moveOpening,
  pointInPolygon,
  type Bay,
  type Opening,
  type OpeningSceneNode,
  type Point,
  type Project,
  type Wall,
} from '../../core'
import type { EditorSession } from '../../bridge'
import { openingCorners, rawOpeningId } from './opening-geometry'
import { openingDragPosition } from './opening-drag'
import { usePlanDrag, type PlanDragHandlers } from './use-plan-drag'
import type { Viewport } from './viewport'

interface OpeningEditingDeps {
  session: EditorSession
  // The single editable opening under the select tool, or null when none is.
  selectedOpening: OpeningSceneNode | null
  viewport: Viewport
}

interface MoveTarget {
  opening: Opening
  hostWall: Wall
  // The openings and the drawn bays on the dragged opening's floor, used to clamp the move against
  // same-wall neighbors; `clampOpeningMove` filters by host wall and id.
  siblings: readonly Opening[]
  bays: readonly Bay[]
}

// Resolve the dragged opening, its host wall, and its floor's openings and bays from the
// project so the release can project the cursor onto the wall and clamp the move;
// null when the floor, opening, or host wall is gone.
function resolveMoveTarget(project: Readonly<Project>, node: OpeningSceneNode): MoveTarget | null {
  const floor = project.floors.find((candidate) => candidate.id === node.floorId)
  const opening = floor?.openings.find((candidate) => candidate.id === rawOpeningId(node))
  const hostWall = floor?.walls.find((wall) => wall.id === opening?.hostWallId)
  if (floor === undefined || opening === undefined || hostWall === undefined) {
    return null
  }
  return { opening, hostWall, siblings: floor.openings, bays: drawnBays(floor) }
}

// Dispatch the undoable along-wall move for the dragged opening, clamped so it
// cannot slide on top of a same-wall neighbor; a missing host wall no-ops so a
// half-resolved project never dispatches a bad command.
function dispatchMove(session: EditorSession, node: OpeningSceneNode, world: Point): void {
  const target = resolveMoveTarget(session.getProject(), node)
  if (target === null) {
    return
  }
  const position = clampOpeningMove(
    target.opening,
    openingDragPosition(target.hostWall, world),
    target.siblings,
    target.bays,
  )
  session.dispatch(moveOpening(node.floorId, rawOpeningId(node), position))
}

/**
 * The footprint drag of the single selected opening under the select tool: a press inside
 * the opening footprint takes it, and release dispatches an undoable `moveOpening` to the
 * along-wall position under the cursor. No live preview this slice.
 */
export function useOpeningEditing({
  session,
  selectedOpening,
  viewport,
}: OpeningEditingDeps): PlanDragHandlers {
  return usePlanDrag<OpeningSceneNode>({
    viewport,
    grab: (press) =>
      selectedOpening && pointInPolygon(press, openingCorners(selectedOpening))
        ? selectedOpening
        : null,
    drop: (opening, at) => dispatchMove(session, opening, at),
  }).handlers
}
