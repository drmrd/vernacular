import { useEffect } from 'react'
import {
  deriveWallNetwork,
  joinPointerPoint,
  moveWallEndpoint,
  pathEnd,
  pathStart,
  WALL_NODE_PREFIX,
  type Point,
  type ProjectCommand,
  type UnitPreferences,
  type WallEnd,
  type WallSceneNode,
} from '../../core'
import type { EditorSession } from '../../bridge'
import { dragReadout, type DragReadout } from './drag-readout'
import type { DrawPlanOptions, PreviewSegment } from './draw-plan'
import { pickWallEndpoint } from './wall-editing'
import { useDragRefusal } from './use-drag-refusal'
import { useHeldAltKey } from './use-held-alt-key'
import type { PlanDragHandlers } from './use-plan-drag'
import { useTransactionDrag, type DragScope, type DragStep } from './use-transaction-drag'
import { useSnapping } from './use-snapping'
import type { Viewport } from './viewport'

// The wall-node id carries the `wall:` namespace (WALL_NODE_PREFIX from core); the
// command takes the raw id.
// A generous grab radius around a handle, in screen pixels, converted to a world
// tolerance so it stays a fixed on-screen target across zoom (like the snap
// tolerance in use-snapping). Slightly larger than the painted handle radius.
const HANDLE_GRAB_PIXELS = 10

const DESCRIPTION = 'Move wall endpoint'

interface WallEditingDeps {
  session: EditorSession
  // The single editable wall under the select tool, or null when none is.
  selectedWall: WallSceneNode | null
  walls: DrawPlanOptions['walls']
  viewport: Viewport
  preferences: UnitPreferences
  /** A change of the tool or of the active floor discards a drag in progress. */
  scope: DragScope
}

export interface WallEditing extends PlanDragHandlers {
  // The live wall preview while one endpoint is dragged, or undefined otherwise.
  preview: PreviewSegment | undefined
  // The reshaped wall's length-and-bearing readout pill anchored at the dragged
  // endpoint while a drag is live, or undefined otherwise.
  readout: DragReadout | undefined
}

function rawWallId(wall: WallSceneNode): string {
  return wall.id.slice(WALL_NODE_PREFIX.length)
}

/** The endpoint not being dragged; its position is the snap/preview origin and the fixed end of the wall. */
function anchorEndpoint(wall: WallSceneNode, dragged: WallEnd): Point {
  const path = wall.path
  return dragged === 'start' ? pathEnd(path) : pathStart(path)
}

/**
 * The wall's current position for the dragged endpoint: where the press draws it, and the point a
 * drag that ends back on it records no undo step for.
 */
function draggedEndpoint(wall: WallSceneNode, dragged: WallEnd): Point {
  const path = wall.path
  return dragged === 'start' ? pathStart(path) : pathEnd(path)
}

function samePoint(a: Point, b: Point): boolean {
  return a.x === b.x && a.y === b.y
}

interface EndpointDrag {
  wall: WallSceneNode
  end: WallEnd
  // The wall drawn with its dragged endpoint at the pointer and the fixed endpoint as the anchor.
  preview: PreviewSegment
}

/** The endpoint of the wall near a press, drawn where it stands. */
function grabEndpoint(wall: WallSceneNode, press: Point, scale: number): EndpointDrag | null {
  const end = pickWallEndpoint(wall, press, HANDLE_GRAB_PIXELS / scale)
  if (end === null) {
    return null
  }
  const preview = { start: anchorEndpoint(wall, end), end: draggedEndpoint(wall, end) }
  return { wall, end, preview }
}

/** The move of the endpoint to this point: none when it lands back on its original position. */
function endpointMoveCommands(drag: EndpointDrag, snapped: Point): readonly ProjectCommand[] {
  if (samePoint(snapped, draggedEndpoint(drag.wall, drag.end))) {
    return []
  }
  return [moveWallEndpoint(drag.wall.floorId, rawWallId(drag.wall), drag.end, snapped)]
}

/**
 * The walls without the facets of the bays on the dragged wall. Those turn with the wall at each
 * step, so an end that snapped to them would move while the pointer stands still.
 */
function withoutOwnFacets(
  walls: DrawPlanOptions['walls'],
  dragged: WallSceneNode,
): DrawPlanOptions['walls'] {
  const draggedId = rawWallId(dragged)
  return walls.filter((wall) => wall.hostWallId !== draggedId)
}

/** The snapped point of the dragged end, joined to the other walls. */
function joinedEnd(drag: EndpointDrag, snapped: Point, walls: DrawPlanOptions['walls']): Point {
  const otherWalls = withoutOwnFacets(walls, drag.wall).filter((wall) => wall.id !== drag.wall.id)
  return joinPointerPoint(snapped, deriveWallNetwork(otherWalls))
}

/**
 * The walls that the end snaps to, as the press found them: the session's document holds the
 * dragged wall where the drag has put it, and the end must not snap to itself.
 */
function wallsAtPress(
  walls: DrawPlanOptions['walls'],
  drag: EndpointDrag | null,
): DrawPlanOptions['walls'] {
  if (drag === null) return walls
  return withoutOwnFacets(walls, drag.wall).map((wall) =>
    wall.id === drag.wall.id ? drag.wall : wall,
  )
}

/**
 * The endpoint drag of the single selected wall under the select tool: a press on a
 * handle takes that endpoint, motion snaps the moving cursor (with the fixed endpoint
 * as the origin) and shows a `moveWallEndpoint` in the session, and release commits it
 * as one undo step. Pressing or releasing Alt settles the preview onto (or off of)
 * the free angle in place, as the wall tool does. A step that a rule refuses says why over the plan.
 */
export function useWallEditing({
  session,
  selectedWall,
  walls,
  viewport,
  preferences,
  scope,
}: WallEditingDeps): WallEditing {
  const follow = (drag: EndpointDrag, rawCursor: Point): DragStep<EndpointDrag> => {
    const end = snapping.resolve(rawCursor)
    return {
      held: { ...drag, preview: { start: drag.preview.start, end } },
      commands: endpointMoveCommands(drag, joinedEnd(drag, end, walls)),
    }
  }
  const { held, stepAgain, handlers } = useTransactionDrag<EndpointDrag>({
    session,
    description: DESCRIPTION,
    viewport,
    scope,
    grab: (press) => selectedWall && grabEndpoint(selectedWall, press, viewport.scale),
    step: follow,
    ...useDragRefusal(),
  })
  const freeAngle = useHeldAltKey(selectedWall !== null)
  const origin = held?.preview.start
  const snapping = useSnapping({ walls: wallsAtPress(walls, held), viewport, origin, freeAngle })
  useEffect(() => {
    stepAgain()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the effect callback is recreated each render, so the drag and snapping are always current; depend only on the modifier toggle
  }, [freeAngle])
  const preview = held?.preview
  const readout = preview && dragReadout(preview.start, preview.end, preferences)

  return { preview, readout, ...handlers }
}
