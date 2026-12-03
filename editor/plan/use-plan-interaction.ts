import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import type { Point } from '../../core'
import type { EditorSession } from '../../bridge'
import type { ToolId } from '../tools/active-tool-context'
import type { DrawPlanOptions } from './draw-plan'
import type { SnapResult } from './snap'
import { useDiscardPointerWallRun } from './use-discard-pointer-wall-run'
import { useHeldAltKey } from './use-held-alt-key'
import type { WallRun } from './use-wall-run'
import { useSnapping, type Snapping } from './use-snapping'
import { useWallPressDrag, type WallPressDrag } from './use-wall-press-drag'
import { eventToCanvas } from './use-viewport-controls'
import { screenToWorld, type Viewport } from './viewport'
import {
  drawingVertex,
  wallGhostSegments,
  wallPreviewSegment,
  type PreviewSegment,
  type WallToolState,
} from './wall-tool'

function eventToWorld(event: PointerEvent<HTMLCanvasElement>, viewport: Viewport): Point {
  return screenToWorld(eventToCanvas(event, event.currentTarget), viewport)
}

/**
 * The corners of the active run the cursor can snap back onto, including the corner
 * being drawn from. Snapping onto the first corner closes the loop; snapping onto the
 * active (last) corner lets a click there end the run without leaving a sliver.
 */
function activeRunCorners(toolState: WallToolState): readonly Point[] {
  return toolState.phase === 'drawing' ? [...toolState.vertices] : []
}

export interface PlanInteractionDeps {
  session: EditorSession
  walls: DrawPlanOptions['walls']
  tool: ToolId
  viewport: Viewport
  // The floor a new wall is drawn on (the active floor); null before any floor is selected.
  activeFloorId: string | null
  // The one wall run the keyboard also draws on.
  wallRun: WallRun
  // Underlay footprint corners to snap to in trace mode; absent when off.
  tracePoints?: readonly Point[]
}

export interface PlanInteraction {
  preview: PreviewSegment | undefined
  ghost: PreviewSegment[]
  snap: SnapResult | null
  onPointerDown: (
    event: PointerEvent<HTMLCanvasElement>,
    reportWallDraw?: (note: string | undefined) => void,
  ) => void
  onPointerMove: (event: PointerEvent<HTMLCanvasElement>) => void
  onPointerUp: WallPressDrag['onRelease']
  onPointerCancel: WallPressDrag['onCancel']
  onDoubleClick: () => void
  onPointerLeave: () => void
}

/**
 * Tracks the Alt (Option on a Mac) key as the held free-angle modifier while the wall
 * tool is active. Holding it suppresses the default angle lock so the cursor draws a
 * free angle; releasing it restores the lock. Reset to false whenever the tool changes.
 */
function useFreeAngleModifier(tool: ToolId): boolean {
  return useHeldAltKey(tool === 'draw-wall')
}

interface FreeAngleResolveDeps {
  tool: ToolId
  freeAngle: boolean
  snapping: Snapping
  setPointer: (pointer: Point | null) => void
}

/**
 * Tracks the last raw (pre-snap) cursor and re-resolves the snapped ghost when the
 * free-angle modifier toggles, so pressing or releasing Alt updates the ghost without a
 * pointer move. Returns a recorder the move handler calls with each raw cursor.
 */
function useReresolveOnFreeAngleToggle({
  tool,
  freeAngle,
  snapping,
  setPointer,
}: FreeAngleResolveDeps): (raw: Point) => void {
  const lastRawCursor = useRef<Point | null>(null)
  useEffect(() => {
    if (tool === 'draw-wall' && lastRawCursor.current !== null) {
      setPointer(snapping.resolve(lastRawCursor.current))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the effect callback is recreated each render, so snapping and setPointer are always current; depend only on the modifier toggle
  }, [freeAngle])
  // A stable recorder: it only writes a ref, so its identity needs no deps, which
  // keeps the move handler's useCallback (which lists it) from re-creating each render.
  return useCallback((raw: Point) => {
    lastRawCursor.current = raw
  }, [])
}

interface WallSnappingDeps {
  walls: DrawPlanOptions['walls']
  viewport: Viewport
  toolState: WallToolState
  tracePoints: readonly Point[] | undefined
  freeAngle: boolean
}

/**
 * Assembles the wall-drawing inputs for `useSnapping`: the draw origin, the
 * underlay trace points, and the open run's corners. The conditional spreads keep
 * the object exactOptionalPropertyTypes-safe, only adding the optional candidate
 * sets when they are present and non-empty.
 */
function wallSnappingInputs({
  walls,
  viewport,
  toolState,
  tracePoints,
  freeAngle,
}: WallSnappingDeps) {
  const openVertices = activeRunCorners(toolState)
  return {
    walls,
    viewport,
    origin: drawingVertex(toolState),
    ...(tracePoints ? { tracePoints } : {}),
    ...(openVertices.length > 0 ? { openVertices } : {}),
    freeAngle,
  }
}

interface WallGestureDeps {
  tool: ToolId
  snapping: Snapping
  setPointer: (pointer: Point | null) => void
  resolveEvent: (event: PointerEvent<HTMLCanvasElement>) => Point
  wallRun: WallRun
  onPress: WallPressDrag['onPress']
}

type WallGesture = Pick<PlanInteraction, 'onPointerDown' | 'onDoubleClick'>

/** A press drops a corner, reports the wall note of any segment it placed, and may start a drag. */
function useWallClick({
  tool,
  resolveEvent,
  wallRun,
  onPress,
}: Omit<WallGestureDeps, 'setPointer' | 'snapping'>): WallGesture['onPointerDown'] {
  return useCallback<WallGesture['onPointerDown']>(
    (event, reportWallDraw) => {
      if (tool !== 'draw-wall') {
        return
      }
      const outcome = wallRun.placeCorner(resolveEvent(event))
      if (outcome.placedSegment) {
        reportWallDraw?.(outcome.note)
      }
      if (!outcome.ended) {
        onPress(event)
      }
    },
    [tool, resolveEvent, wallRun, onPress],
  )
}

/**
 * Clears the cursor and the snap indicator whenever the run is at rest, so a run the
 * keyboard ends with Enter or Escape leaves no rubber band or snap marker behind.
 * They belong to the pointer rather than to the run, so `useWallRun` stays free of them.
 */
function useClearPointerWhenRunRests(
  phase: WallToolState['phase'],
  setPointer: (pointer: Point | null) => void,
  clearSnap: () => void,
): void {
  useEffect(() => {
    if (phase === 'idle') {
      setPointer(null)
      clearSnap()
    }
  }, [phase, setPointer, clearSnap])
}

/**
 * Wires the pointer to the shared wall run: a press drops a corner and may start a drag,
 * a double-click ends the run. The double-click clears the cursor and the snap indicator
 * at once; `useClearPointerWhenRunRests` clears them however else the run comes to rest.
 */
function useWallGesture({
  tool,
  snapping,
  setPointer,
  resolveEvent,
  wallRun,
  onPress,
}: WallGestureDeps): WallGesture {
  const onPointerDown = useWallClick({ tool, resolveEvent, wallRun, onPress })

  const finish = useCallback(() => {
    wallRun.finish()
    setPointer(null)
    snapping.clear()
  }, [wallRun, setPointer, snapping])

  useClearPointerWhenRunRests(wallRun.state.phase, setPointer, snapping.clear)

  const onDoubleClick = useCallback(() => {
    if (tool === 'draw-wall') {
      finish()
    }
  }, [tool, finish])

  return { onDoubleClick, onPointerDown }
}

/** Translates pointer events into wall-tool actions, the live preview, and the snap indicator. */
export function usePlanInteraction(deps: PlanInteractionDeps): PlanInteraction {
  const { walls, tool, viewport, tracePoints, wallRun } = deps
  const [pointer, setPointer] = useState<Point | null>(null)
  const freeAngle = useFreeAngleModifier(tool)
  const snapping = useSnapping(
    wallSnappingInputs({ walls, viewport, toolState: wallRun.state, tracePoints, freeAngle }),
  )
  const recordRawCursor = useReresolveOnFreeAngleToggle({ tool, freeAngle, snapping, setPointer })
  useDiscardPointerWallRun(deps, { setPointer, clearSnap: snapping.clear })

  const resolveEvent = useCallback(
    (event: PointerEvent<HTMLCanvasElement>) => snapping.resolve(eventToWorld(event, viewport)),
    [snapping, viewport],
  )
  const press = useWallPressDrag({ tool, wallRun, resolve: resolveEvent })
  const { onMove: onPressMove, onPress, onRelease, onCancel } = press
  const gesture = { tool, snapping, setPointer, resolveEvent, wallRun, onPress }
  const { onDoubleClick, onPointerDown } = useWallGesture(gesture)

  // Track the cursor only while the wall tool is active; this drives the live
  // rubber-band preview and the snap indicator. The select tool needs neither.
  const onPointerMove = useCallback(
    (event: PointerEvent<HTMLCanvasElement>) => {
      if (tool === 'draw-wall') {
        const raw = eventToWorld(event, viewport)
        recordRawCursor(raw)
        setPointer(snapping.resolve(raw))
        onPressMove(event)
      }
    },
    [tool, viewport, snapping, recordRawCursor, onPressMove],
  )

  const onPointerLeave = useCallback(() => {
    setPointer(null)
    snapping.clear()
  }, [snapping])

  const preview =
    tool === 'draw-wall' && pointer ? wallPreviewSegment(wallRun.state, pointer) : undefined
  const ghost = tool === 'draw-wall' ? wallGhostSegments(wallRun.state) : []
  const snap = tool === 'draw-wall' ? snapping.snap : null

  const handlers = { onPointerDown, onPointerMove, onDoubleClick, onPointerLeave }
  return { preview, ghost, snap, ...handlers, onPointerUp: onRelease, onPointerCancel: onCancel }
}
