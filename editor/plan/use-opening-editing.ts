import {
  clampOpeningMove,
  drawnBays,
  keptOnHostWall,
  moveOpening,
  sameElement,
  type Bay,
  type Opening,
  type OpeningSceneNode,
  type Point,
  type Project,
  type Wall,
} from '../../core'
import type { EditorSession } from '../../bridge'
import { rawOpeningId } from './opening-geometry'
import { openingDragPosition } from './opening-drag'
import type { ClickTargetAt } from './plan-click-target'
import { useDragRefusal } from './use-drag-refusal'
import type { PlanDragHandlers } from './use-plan-drag'
import { useTransactionDrag, type DragScope, type DragStep } from './use-transaction-drag'
import type { Viewport } from './viewport'

const DESCRIPTION = 'Move opening'

interface OpeningEditingDeps {
  session: EditorSession
  // The single editable opening under the select tool, or null when none is.
  selectedOpening: OpeningSceneNode | null
  /** The element that a click at a point selects. */
  clickTargetAt: ClickTargetAt
  viewport: Viewport
  /** A change of the tool or of the active floor discards a drag in progress. */
  scope: DragScope
}

interface MoveTarget {
  node: OpeningSceneNode
  // The opening where its wall holds it, which is where the plan draws it.
  opening: Opening
  hostWall: Wall
  // The openings and the drawn bays on the dragged opening's floor, used to clamp the move against
  // same-wall neighbors; `clampOpeningMove` filters by host wall and id.
  siblings: readonly Opening[]
  bays: readonly Bay[]
}

// Resolve the dragged opening, its host wall, and its floor's openings and bays from the
// project so each step can project the cursor onto the wall and clamp the move;
// null when the floor, opening, or host wall is gone.
function resolveMoveTarget(project: Readonly<Project>, node: OpeningSceneNode): MoveTarget | null {
  const floor = project.floors.find((candidate) => candidate.id === node.floorId)
  const opening = floor?.openings.find((candidate) => candidate.id === rawOpeningId(node))
  const hostWall = floor?.walls.find((wall) => wall.id === opening?.hostWallId)
  if (floor === undefined || opening === undefined || hostWall === undefined) {
    return null
  }
  return {
    node,
    opening: keptOnHostWall(opening, [hostWall]),
    hostWall,
    siblings: floor.openings,
    bays: drawnBays(floor),
  }
}

// The along-wall move of the dragged opening to the cursor, clamped so it cannot pass the end of its
// wall or slide on top of a same-wall neighbor.
function moveStep(target: MoveTarget, world: Point): DragStep<MoveTarget> {
  const { opening, hostWall, siblings, bays } = target
  const atCursor = { ...opening, position: openingDragPosition(hostWall, world) }
  const onWall = keptOnHostWall(atCursor, [hostWall])
  const position = clampOpeningMove(opening, onWall.position, siblings, bays)
  const { node } = target
  return { held: target, commands: [moveOpening(node.floorId, rawOpeningId(node), position)] }
}

/**
 * The footprint drag of the single selected opening under the select tool: a press that a
 * click would give to it takes it, each step moves it along its wall in the session, and the release
 * commits the move as one undo step. A step that a rule refuses says why over the plan.
 */
export function useOpeningEditing({
  session,
  selectedOpening,
  clickTargetAt,
  viewport,
  scope,
}: OpeningEditingDeps): PlanDragHandlers {
  return useTransactionDrag<MoveTarget>({
    session,
    description: DESCRIPTION,
    viewport,
    scope,
    // The press finds the document as committed, so the clamp holds against it for the whole drag.
    grab: (press) => {
      const target = clickTargetAt(press)
      return selectedOpening && target && sameElement(target, selectedOpening.element)
        ? resolveMoveTarget(session.getProject(), selectedOpening)
        : null
    },
    step: moveStep,
    ...useDragRefusal(),
  }).handlers
}
