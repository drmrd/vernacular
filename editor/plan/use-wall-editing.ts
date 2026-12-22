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
import { createDragTransaction, type DragTransaction } from './drag-transaction'
import type { DrawPlanOptions, PreviewSegment } from './draw-plan'
import { pickWallEndpoint } from './wall-editing'
import { useHeldAltKey } from './use-held-alt-key'
import { usePlanDrag, type PlanDragHandlers } from './use-plan-drag'
import { useSnapping } from './use-snapping'
import type { Viewport } from './viewport'

// The wall-node id carries the `wall:` namespace (WALL_NODE_PREFIX from core); the
// command takes the raw id.
// A generous grab radius around a handle, in screen pixels, converted to a world
// tolerance so it stays a fixed on-screen target across zoom (like the snap
// tolerance in use-snapping). Slightly larger than the painted handle radius.
const HANDLE_GRAB_PIXELS = 10

const ESCAPE_KEY = 'Escape'

const DESCRIPTION = 'Move wall endpoint'

interface WallEditingDeps {
  session: EditorSession
  // The single editable wall under the select tool, or null when none is.
  selectedWall: WallSceneNode | null
  walls: DrawPlanOptions['walls']
  viewport: Viewport
  preferences: UnitPreferences
}

export interface WallEditing extends PlanDragHandlers {
  // The live wall preview while one endpoint is dragged, or undefined otherwise.
  preview: PreviewSegment | undefined
  // The reshaped wall's length-and-bearing readout pill anchored at the dragged
  // endpoint while a drag is live, or undefined otherwise.
  readout: DragReadout | undefined
}

/** The endpoint not being dragged; its position is the snap/preview origin and the fixed end of the wall. */
function anchorEndpoint(wall: WallSceneNode, dragged: WallEnd): Point {
  const path = wall.path
  return dragged === 'start' ? pathEnd(path) : pathStart(path)
}

/** The wall's current position for the dragged endpoint, so a no-move release dispatches nothing. */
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
  // The last raw (pre-snap) cursor of the drag, so a modifier toggle with the pointer
  // held still can re-resolve in place.
  rawCursor?: Point
  // The wall drawn with its dragged endpoint at the pointer and the fixed endpoint as the anchor.
  preview: PreviewSegment
  /** Holds the moved end in the session from the first step until the release. */
  transaction: DragTransaction
}

type GrabbedEndpoint = Omit<EndpointDrag, 'transaction'>

/** The endpoint of the wall near a press, drawn where it stands. */
function grabEndpoint(wall: WallSceneNode, press: Point, scale: number): GrabbedEndpoint | null {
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
  const wallId = drag.wall.id.slice(WALL_NODE_PREFIX.length)
  return [moveWallEndpoint(drag.wall.floorId, wallId, drag.end, snapped)]
}

/** Shows the move of the end to the snapped point, joined to the other walls, in the session. */
function stepTo(drag: EndpointDrag, snapped: Point, walls: DrawPlanOptions['walls']): void {
  const otherWalls = walls.filter((wall) => wall.id !== drag.wall.id)
  const joined = joinPointerPoint(snapped, deriveWallNetwork(otherWalls))
  drag.transaction.update(endpointMoveCommands(drag, joined))
}

/**
 * The walls as the press found them: the session's document holds the dragged wall where the drag
 * has put it, and the end must not snap to itself.
 */
function wallsAtPress(
  walls: DrawPlanOptions['walls'],
  drag: EndpointDrag | null,
): DrawPlanOptions['walls'] {
  if (drag === null) return walls
  return walls.map((wall) => (wall.id === drag.wall.id ? drag.wall : wall))
}

/** Escape ends a drag and gives back the wall as it was at the press. */
function useCancelEndpointDragOnEscape(held: EndpointDrag | null, letGo: () => void): void {
  useEffect(() => {
    if (held === null) return undefined
    const listener = (event: KeyboardEvent): void => {
      if (event.key !== ESCAPE_KEY) return
      held.transaction.cancel()
      letGo()
    }
    window.addEventListener('keydown', listener, true)
    return () => window.removeEventListener('keydown', listener, true)
  }, [held, letGo])
}

/**
 * The endpoint drag of the single selected wall under the select tool: a press on a
 * handle takes that endpoint, motion snaps the moving cursor (with the fixed endpoint
 * as the origin) and shows a `moveWallEndpoint` in the session, and release commits it
 * as one undo step. Pressing or releasing Alt settles the preview onto (or off of)
 * the free angle in place, as the wall tool does.
 */
export function useWallEditing({
  session,
  selectedWall,
  walls,
  viewport,
  preferences,
}: WallEditingDeps): WallEditing {
  const follow = (drag: EndpointDrag, rawCursor: Point): EndpointDrag => {
    const end = snapping.resolve(rawCursor)
    stepTo(drag, end, walls)
    return { ...drag, rawCursor, preview: { start: drag.preview.start, end } }
  }
  const { held, update, letGo, handlers } = usePlanDrag<EndpointDrag>({
    viewport,
    grab: (press) => {
      const grabbed = selectedWall && grabEndpoint(selectedWall, press, viewport.scale)
      return grabbed && { ...grabbed, transaction: createDragTransaction(session, DESCRIPTION) }
    },
    move: follow,
    drop: (drag, rawCursor) => {
      stepTo(drag, snapping.resolve(rawCursor), walls)
      drag.transaction.commit()
    },
    cancel: (drag) => drag.transaction.cancel(),
  })
  useCancelEndpointDragOnEscape(held, letGo)
  const freeAngle = useHeldAltKey(selectedWall !== null)
  const origin = held?.preview.start
  const snapping = useSnapping({ walls: wallsAtPress(walls, held), viewport, origin, freeAngle })
  useEffect(() => {
    update((drag) => (drag.rawCursor ? follow(drag, drag.rawCursor) : drag))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the effect callback is recreated each render, so the drag and snapping are always current; depend only on the modifier toggle
  }, [freeAngle])
  const preview = held?.preview
  const readout = preview && dragReadout(preview.start, preview.end, preferences)

  return { preview, readout, ...handlers }
}
