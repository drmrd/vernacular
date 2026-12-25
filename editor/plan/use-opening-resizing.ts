import {
  clampOpeningResizeJamb,
  distance,
  keptOnHostWall,
  MIN_OPENING_WIDTH_MM,
  pathEnd,
  pathStart,
  WALL_NODE_PREFIX,
  resizeOpeningEdge,
  type Bay,
  type Opening,
  type OpeningSceneNode,
  type Point,
  type Project,
  type SceneGraph,
  type UnitPreferences,
  type WallSceneNode,
} from '../../core'
import type { EditorSession } from '../../bridge'
import { lengthReadout, type DragReadout } from './drag-readout'
import { projectPointOntoWall, rawOpeningId } from './opening-geometry'
import { floorBays, floorOpenings, floorWalls } from './opening-inspector-context'
import {
  computeOpeningResize,
  pickOpeningResizeHandle,
  snapJambToWallEnd,
  type OpeningResize,
  type OpeningResizeEdge,
} from './opening-resize'
import { useDragRefusal } from './use-drag-refusal'
import type { PlanDragHandlers } from './use-plan-drag'
import { useTransactionDrag, type DragScope, type DragStep } from './use-transaction-drag'
import type { Viewport } from './viewport'

// A generous grab radius around a jamb handle, in screen pixels, converted to a world
// tolerance so it stays a fixed on-screen target across zoom. It doubles as the
// snap-to-wall-end tolerance, matching the wall-editing handle grab.
const HANDLE_GRAB_PIXELS = 10

const DESCRIPTION = 'Resize opening'

interface OpeningResizingDeps {
  session: EditorSession
  // The single editable opening under the select tool, or null when none is.
  selectedOpening: OpeningSceneNode | null
  graph: SceneGraph
  viewport: Viewport
  preferences: UnitPreferences
  /** A change of the tool or of the active floor discards a drag in progress. */
  scope: DragScope
}

export interface OpeningResizing extends PlanDragHandlers {
  // The dragged opening's live width readout pill, anchored at the cursor while a
  // jamb drag is in progress, or undefined otherwise.
  readout: DragReadout | undefined
}

// The opening's host wall in the scene graph (its full start-to-end span), matched by
// the opening's host wall id; null when the opening has no host or it is gone.
function findHostWall(graph: SceneGraph, opening: OpeningSceneNode): WallSceneNode | null {
  if (opening.hostWallId === undefined) {
    return null
  }
  return (
    graph.walls.find((wall) => wall.id.slice(WALL_NODE_PREFIX.length) === opening.hostWallId) ??
    null
  )
}

interface JambDrag {
  // The opening as the plan drew it at the press, which finds the handle and names the opening.
  node: OpeningSceneNode
  hostWall: WallSceneNode
  edge: OpeningResizeEdge
  // The opening where its wall holds it, and its floor's openings and bays, captured at grab time
  // so the live resize can clamp the jamb against same-wall neighbors. The press can apply a typed
  // width first, so the opening can differ from the node.
  opening: Opening
  siblings: readonly Opening[]
  bays: readonly Bay[]
  readout?: DragReadout
}

// The opening of the node as the project has it now, with the openings and bays on its floor;
// null when the floor or opening is gone.
function resolveResizeTarget(
  project: Readonly<Project>,
  node: OpeningSceneNode,
): Pick<JambDrag, 'opening' | 'siblings' | 'bays'> | null {
  const { floorId } = node
  const siblings = floorOpenings(project, floorId)
  const opening = siblings.find((candidate) => candidate.id === rawOpeningId(node))
  if (opening === undefined) return null
  return {
    opening: keptOnHostWall(opening, floorWalls(project, floorId)),
    siblings,
    bays: floorBays(project, floorId),
  }
}

// The clamped, snapped resize for the cursor: project the cursor onto the host wall to
// find the dragged jamb, snap it to a wall end, clamp it so the resized span cannot
// overlap a same-wall neighbor, and recompute the width and center with the opposite
// jamb fixed.
function resolveResize(drag: JambDrag, world: Point, viewport: Viewport): OpeningResize {
  const { opening, hostWall, edge, siblings, bays } = drag
  const path = hostWall.path
  const start = pathStart(path)
  const end = pathEnd(path)
  const wallLength = distance(start, end)
  const rawJamb = projectPointOntoWall(start, end, world)
  const snapped = snapJambToWallEnd(rawJamb, wallLength, HANDLE_GRAB_PIXELS / viewport.scale)
  const guardedJamb = clampOpeningResizeJamb(opening, edge, snapped, siblings, bays)
  return computeOpeningResize({
    edge,
    draggedJambPosition: guardedJamb,
    width: opening.width,
    position: opening.position,
    wallLength,
    minWidth: MIN_OPENING_WIDTH_MM,
  })
}

/** The jamb handle of the selected opening near a press, with what its resize is clamped against. */
function grabJamb(
  { session, selectedOpening, graph, viewport }: OpeningResizingDeps,
  press: Point,
): JambDrag | null {
  if (selectedOpening === null) {
    return null
  }
  const hostWall = findHostWall(graph, selectedOpening)
  const edge = pickOpeningResizeHandle(selectedOpening, press, HANDLE_GRAB_PIXELS / viewport.scale)
  if (hostWall === null || edge === null) {
    return null
  }
  const target = resolveResizeTarget(session.getProject(), selectedOpening)
  return target && { node: selectedOpening, hostWall, edge, ...target }
}

/**
 * The jamb resize of the single selected opening under the select tool: a press on a jamb
 * handle takes that jamb, each step clamps and snaps it, resizes the opening in the session, and
 * reads the width near the cursor, and the release commits the resize as one undo step.
 */
export function useOpeningResizing(deps: OpeningResizingDeps): OpeningResizing {
  const { session, viewport, preferences } = deps
  const step = (drag: JambDrag, at: Point): DragStep<JambDrag> => {
    const { width, position } = resolveResize(drag, at, viewport)
    const { node } = drag
    return {
      held: { ...drag, readout: lengthReadout(at, width, preferences) },
      commands: [resizeOpeningEdge(node.floorId, rawOpeningId(node), width, position)],
    }
  }
  const { held, handlers } = useTransactionDrag<JambDrag>({
    session,
    description: DESCRIPTION,
    viewport,
    scope: deps.scope,
    grab: (press) => grabJamb(deps, press),
    step,
    ...useDragRefusal(),
  })
  return { readout: held?.readout, ...handlers }
}
