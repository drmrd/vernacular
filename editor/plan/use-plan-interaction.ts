import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type PointerEvent,
  type RefObject,
  type SetStateAction,
} from 'react'
import type { Point, SceneGraph } from '../../core'
import type { EditorSession } from '../../bridge'
import type { ToolId } from '../tools/active-tool-context'
import type { DrawPlanOptions } from './draw-plan'
import type { SnapResult } from './snap'
import { useDiscardPointerWallRun } from './use-discard-pointer-wall-run'
import { useHeldAltKey } from './use-held-alt-key'
import { useWallKeyboard } from './use-wall-keyboard'
import { useSnapping, type Snapping } from './use-snapping'
import { eventToCanvas } from './use-viewport-controls'
import { screenToWorld, type Viewport } from './viewport'
import { dispatchWallVertex } from './dispatch-wall-vertex'
import {
  backspaceWallTool,
  cancelWallTool,
  drawingVertex,
  finishWallTool,
  IDLE_WALL_TOOL,
  wallGhostSegments,
  wallPreviewSegment,
  type PreviewSegment,
  type WallToolState,
} from './wall-tool'

interface PointerContext {
  session: EditorSession
  tool: ToolId
  toolState: WallToolState
  activeFloorId: string | null
}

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

/** The floor a new wall lands on: the active floor, falling back to the first floor
 *  when none is active yet (a single-floor project before any switch). */
function drawFloorId(context: PointerContext): string | undefined {
  return context.activeFloorId ?? context.session.getProject().floors[0]?.id
}

/** The next wall-tool state after a click, and what the click placed and added. */
interface PointerOutcome {
  state: WallToolState
  placedSegment: boolean
  addedWall: boolean
  note?: string | undefined
}

/** Applies a wall-tool click and returns the next wall-tool state; other tools are inert here. */
function applyPointer(world: Point, context: PointerContext): PointerOutcome {
  if (context.tool !== 'draw-wall') {
    return { state: context.toolState, placedSegment: false, addedWall: false }
  }
  const floorId = drawFloorId(context)
  if (floorId === undefined) {
    return { state: context.toolState, placedSegment: false, addedWall: false }
  }
  const { state, commands, dispatched, note } = dispatchWallVertex(context, world, floorId)
  const placedSegment = (commands?.length ?? 0) > 0
  return { state, placedSegment, addedWall: dispatched, note }
}

/** Whether the run still owns the newest recorded change, and a way to claim it. */
interface HistoryOwnership {
  markCommitted: () => void
  ownsNewestChange: () => boolean
}

/**
 * Tracks whether the newest entry in history is still the segment this run
 * committed. A history entry carries no identity the editor can read, but the
 * session's scene graph is memoized by an internal version, so its reference
 * survives exactly as long as nothing new is recorded. The run keeps the graph it
 * saw right after committing a segment; any later change (a delete under the select
 * tool, an undo, another tool's command) replaces that reference. Backspace steps a
 * segment back only while the reference still matches, so a run can never undo, or
 * step off, somebody else's work.
 */
function useHistoryOwnership(session: EditorSession): HistoryOwnership {
  const committedGraph = useRef<SceneGraph | null>(null)
  // One object for the hook's lifetime: both methods read the ref, so the pointer
  // and keyboard callbacks that list it are never rebuilt.
  const ownership = useRef<HistoryOwnership>({
    markCommitted: () => {
      committedGraph.current = session.getSceneGraph()
    },
    ownsNewestChange: () =>
      committedGraph.current !== null && committedGraph.current === session.getSceneGraph(),
  })
  return ownership.current
}

export interface PlanInteractionDeps {
  session: EditorSession
  walls: DrawPlanOptions['walls']
  tool: ToolId
  viewport: Viewport
  // The floor a new wall is drawn on (the active floor); null before any floor is selected.
  activeFloorId: string | null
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

interface SegmentStepBackDeps {
  session: EditorSession
  setToolState: Dispatch<SetStateAction<WallToolState>>
  // The live run, read through the ref the gesture hook refreshes every render.
  run: { current: WallToolState }
  history: HistoryOwnership
  // By corner position: whether the segment ending at that corner added a wall.
  // Each placed segment overwrites its entry, so no earlier run's entry is read.
  addedWallAt: { current: boolean[] }
}

/**
 * Backspace steps the draw-from corner back one and undoes the wall that corner's
 * segment added. A segment that added no wall steps back with nothing to undo, and
 * an anchor-only run (one corner, no segment) just cancels.
 *
 * When the corner's segment added a wall and the run no longer owns the newest
 * change, Backspace does nothing. Stepping the corner back there would leave the run
 * drawing from a corner whose wall is still standing, so the next click would fork a
 * segment off a stale anchor instead of continuing the run.
 */
function useSegmentStepBack(deps: SegmentStepBackDeps) {
  const { session, setToolState, run, history, addedWallAt } = deps
  return useCallback(() => {
    const state = run.current
    if (state.phase === 'drawing' && addedWallAt.current[state.vertices.length - 1]) {
      if (!history.ownsNewestChange()) {
        return
      }
      session.undo()
      // Claims whatever change is newest after the undo, without checking this run made it.
      history.markCommitted()
    }
    setToolState((current) => backspaceWallTool(current))
  }, [session, setToolState, run, history, addedWallAt])
}

interface WallGestureDeps {
  session: EditorSession
  tool: ToolId
  snapping: Snapping
  toolState: WallToolState
  setToolState: Dispatch<SetStateAction<WallToolState>>
  setPointer: (pointer: Point | null) => void
  viewport: Viewport
  activeFloorId: string | null
}

type WallGesture = Pick<PlanInteraction, 'onPointerDown' | 'onDoubleClick'>

// Abandons an open run and reports whether there was one, so the Escape ladder
// knows whether this rung answered the key. A sibling of useSegmentStepBack: both
// read the live run through the ref so the callback identity survives corners.
function useWallRunCancel(deps: {
  snapping: WallGestureDeps['snapping']
  setToolState: WallGestureDeps['setToolState']
  setPointer: WallGestureDeps['setPointer']
  run: RefObject<WallToolState>
}): () => boolean {
  const { snapping, setToolState, setPointer, run } = deps
  return useCallback(() => {
    const wasDrawing = run.current.phase === 'drawing'
    setToolState(cancelWallTool)
    setPointer(null)
    snapping.clear()
    return wasDrawing
  }, [snapping, setToolState, setPointer, run])
}

type WallClickDeps = Omit<WallGestureDeps, 'setPointer'> &
  Pick<SegmentStepBackDeps, 'history' | 'addedWallAt'>

/** A click drops a corner, records what its segment added, and reports the wall note. */
function useWallClick(deps: WallClickDeps): WallGesture['onPointerDown'] {
  const { session, tool, snapping, toolState, setToolState, viewport, activeFloorId } = deps
  const { history, addedWallAt } = deps
  return useCallback<WallGesture['onPointerDown']>(
    (event, reportWallDraw) => {
      const world = snapping.resolve(eventToWorld(event, viewport))
      const outcome = applyPointer(world, { session, tool, toolState, activeFloorId })
      if (outcome.addedWall) {
        history.markCommitted()
      }
      if (outcome.placedSegment) {
        if (outcome.state.phase === 'drawing') {
          addedWallAt.current[outcome.state.vertices.length - 1] = outcome.addedWall
        }
        reportWallDraw?.(outcome.note)
      }
      setToolState(outcome.state)
    },
    [
      session,
      tool,
      toolState,
      viewport,
      snapping,
      activeFloorId,
      history,
      addedWallAt,
      setToolState,
    ],
  )
}

/**
 * Owns a wall run's whole commit lifecycle: a click drops a corner and adds the
 * part of the segment behind it that no wall covers yet, Backspace steps that
 * segment back, and Enter or a double-click ends the run and clears the cursor and
 * snap indicator. Keeping the commit and the step-back in one hook is what lets the
 * run know whether it still owns the newest entry in history. The latest tool state
 * is read through a ref that is updated every render, so `finish` reads the current
 * run without listing `toolState` in its deps and without re-subscribing the
 * keyboard effect on every dropped corner.
 */
function useWallGesture({
  session,
  tool,
  snapping,
  toolState,
  setToolState,
  setPointer,
  viewport,
  activeFloorId,
}: WallGestureDeps): WallGesture {
  const toolStateRef = useRef(toolState)
  toolStateRef.current = toolState
  const history = useHistoryOwnership(session)
  const addedWallAt = useRef<boolean[]>([])
  const click = { session, tool, snapping, toolState, setToolState, viewport, activeFloorId }
  const onPointerDown = useWallClick({ ...click, history, addedWallAt })

  const finish = useCallback(() => {
    setToolState((state) => finishWallTool(state).state)
    setPointer(null)
    snapping.clear()
  }, [snapping, setToolState, setPointer])

  const stepBack = { session, setToolState, run: toolStateRef, history, addedWallAt }
  const backspace = useSegmentStepBack(stepBack)
  const cancel = useWallRunCancel({ snapping, setToolState, setPointer, run: toolStateRef })

  useWallKeyboard({ tool, finish, backspace, cancel })

  const onDoubleClick = useCallback(() => {
    if (tool === 'draw-wall') {
      finish()
    }
  }, [tool, finish])

  return { onDoubleClick, onPointerDown }
}

/** Translates pointer events into wall-tool actions, the live preview, and the snap indicator. */
export function usePlanInteraction(deps: PlanInteractionDeps): PlanInteraction {
  const { session, walls, tool, viewport, tracePoints, activeFloorId } = deps
  const [toolState, setToolState] = useState<WallToolState>(IDLE_WALL_TOOL)
  const [pointer, setPointer] = useState<Point | null>(null)
  const freeAngle = useFreeAngleModifier(tool)
  const snapping = useSnapping(
    wallSnappingInputs({ walls, viewport, toolState, tracePoints, freeAngle }),
  )
  const recordRawCursor = useReresolveOnFreeAngleToggle({ tool, freeAngle, snapping, setPointer })
  useDiscardPointerWallRun(deps, { setToolState, setPointer, clearSnap: snapping.clear })

  const gesture = { session, tool, snapping, toolState, setToolState, setPointer }
  const { onDoubleClick, onPointerDown } = useWallGesture({ ...gesture, viewport, activeFloorId })

  // Track the cursor only while the wall tool is active; this drives the live
  // rubber-band preview and the snap indicator. The select tool needs neither.
  const onPointerMove = useCallback(
    (event: PointerEvent<HTMLCanvasElement>) => {
      if (tool === 'draw-wall') {
        const raw = eventToWorld(event, viewport)
        recordRawCursor(raw)
        setPointer(snapping.resolve(raw))
      }
    },
    [tool, viewport, snapping, recordRawCursor],
  )

  const onPointerLeave = useCallback(() => {
    setPointer(null)
    snapping.clear()
  }, [snapping])

  const preview =
    tool === 'draw-wall' && pointer ? wallPreviewSegment(toolState, pointer) : undefined
  const ghost = tool === 'draw-wall' ? wallGhostSegments(toolState) : []
  const snap = tool === 'draw-wall' ? snapping.snap : null

  return { preview, ghost, snap, onPointerDown, onPointerMove, onDoubleClick, onPointerLeave }
}
