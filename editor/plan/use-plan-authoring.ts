import { useCallback, useEffect, useMemo, useState } from 'react'
import { type LibraryItem, type Point, type SceneGraph } from '../../core'
import type { EditorSession, SelectionStore } from '../../bridge'
import type { ToolId } from '../tools/active-tool-context'
import { isRepeatedEnter } from '../design-system'
import { isActivationPressAlreadyHandled } from './activation-keys'
import { buttonOwnsEnter, fieldOwnsKey } from './keyboard-guard'
import { IDLE_DIMENSION_TOOL, type DimensionToolState } from './dimension-tool'
import {
  handleDimensionKey,
  handleFurnitureKey,
  handleOpeningKey,
  handleStairKey,
  type AuthoringRun,
  type DimensionKeyContext,
  type OpeningKeyContext,
} from './authoring-tool-handlers'
import { useClaimBackspaceWhile } from './use-claim-backspace-while'
import type { WallRun } from './use-wall-run'
import { handleWallKey, NEWER_CHANGE_REASON } from './wall-key-handler'
import { drawingVertex } from './wall-tool'
import { useOpeningTool } from './opening-tool-context'
import type { RunScope } from './run-scope'

// The keyboard authoring run seeds its candidate at the world origin when no
// viewport is supplied, so the candidate is reachable before any pointer move.
const ORIGIN: Point = { x: 0, y: 0 }

export interface PlanAuthoringDeps {
  session: EditorSession
  selection: SelectionStore
  tool: ToolId
  activeFloorId: string | null
  /** The one wall run the pointer also draws on. */
  wallRun: WallRun
  /** Wall graph the opening branch projects the candidate onto via placeOpeningTarget. */
  graph?: SceneGraph
  /** Element-type id the opening branch places (e.g. 'single-swing-door'). */
  placementType?: string
  /** The library item armed for placement the furniture branch drops, or null. */
  armed?: LibraryItem | null
  /** The ghost rotation in degrees applied to a dropped furniture instance. */
  rotation?: number
}

export interface WallDrawNotice {
  text: string
  attempt: number
}

export interface PlanAuthoringResult {
  candidate: Point
  announcement: string
  wallNotice: WallDrawNotice | undefined
  reportWallDraw: (note: string | undefined) => void
  // A pointer move calls this so a fresh snap/selection announcement is not
  // permanently masked by a stale keyboard-authoring step: the live region
  // otherwise keeps prioritizing the non-empty authoring announcement.
  clearAnnouncement: () => void
}

// Only the creative tools that drop free points on the canvas are wired here.
type AuthoringTool = 'draw-wall' | 'dimension' | 'place-opening' | 'place-furniture' | 'place-stair'

function isAuthoringTool(tool: ToolId): tool is AuthoringTool {
  return (
    tool === 'draw-wall' ||
    tool === 'dimension' ||
    tool === 'place-opening' ||
    tool === 'place-furniture' ||
    tool === 'place-stair'
  )
}

// The full set of per-tool state and graph the window listener routes a
// keystroke into, threaded as one object so the hook body stays lean.
interface AuthoringTools {
  tool: ToolId
  run: AuthoringRun
  wallRun: WallRun
  dimensionState: DimensionKeyContext['toolState']
  setDimensionState: DimensionKeyContext['setToolState']
  graph: SceneGraph | undefined
  placementType: string | undefined
  armed: LibraryItem | null
  rotation: number
  setPlacementRefusal: OpeningKeyContext['setPlacementRefusal']
}

// A tool-state slot's current value and setter, paired so the call site can pass
// the dimension tool's state and setter as one nested, single-line argument
// instead of two flat properties.
interface ToolStateSlot<State> {
  state: State
  setState: (state: State) => void
}

// The graph and placement values that only the opening, furniture, and stair
// branches read, grouped so the call site can pass them as one line.
interface AuthoringPlacementDeps {
  graph: SceneGraph | undefined
  placementType: string | undefined
  armed: LibraryItem | null
  rotation: number
  setPlacementRefusal: OpeningKeyContext['setPlacementRefusal']
}

// Assembles the AuthoringTools payload the window listener routes a keystroke
// into. Split out of the hook body so usePlanAuthoring stays under the line
// budget; callers pass the same values the hook's effect dependency array
// lists, so this stays free of any dependency the array does not already track.
function buildAuthoringTools(
  run: AuthoringRun,
  tool: ToolId,
  perToolInputs: {
    wallRun: WallRun
    dimension: ToolStateSlot<DimensionToolState>
    placement: AuthoringPlacementDeps
  },
): AuthoringTools {
  return {
    tool,
    run,
    wallRun: perToolInputs.wallRun,
    dimensionState: perToolInputs.dimension.state,
    setDimensionState: perToolInputs.dimension.setState,
    graph: perToolInputs.placement.graph,
    placementType: perToolInputs.placement.placementType,
    armed: perToolInputs.placement.armed,
    rotation: perToolInputs.placement.rotation,
    setPlacementRefusal: perToolInputs.placement.setPlacementRefusal,
  }
}

// Install the window keydown listener that routes a keystroke to the active
// tool, with cleanup. Kept out of the hook body so usePlanAuthoring stays lean.
// An entity proxy selects on Enter or Space and prevents the default, so the tool
// must not act on the same press. Other handled keys such as Escape still reach
// the tool, because the tool must still cancel a run. A focused button owns Enter
// (ADR-0155), except the armed tool's chip and a pressed control that armed the
// tool.
function listenForAuthoringKeys(tools: AuthoringTools): () => void {
  const listener = (event: KeyboardEvent): void => {
    if (fieldOwnsKey(event.target, event.key) || buttonOwnsEnter(event.target, event.key)) {
      return
    }
    if (isActivationPressAlreadyHandled(event)) return
    if (isRepeatedEnter(event)) event.preventDefault()
    else routeAuthoringKey(tools, event)
  }
  window.addEventListener('keydown', listener)
  return () => {
    window.removeEventListener('keydown', listener)
  }
}

// Route one keystroke to the active tool's handler, building that handler's
// context inline. Each authoring tool names its own branch explicitly and an
// unhandled tool does nothing, so a new tool (e.g. furniture) adds its own case
// without inheriting another tool's branch as an accidental fallback. Each handler
// runs its own arrow-nudge prologue, so this only picks the branch by tool.
function routeAuthoringKey(tools: AuthoringTools, event: KeyboardEvent): void {
  const { run } = tools
  switch (tools.tool) {
    case 'draw-wall':
      handleWallKey({ ...run, event, wallRun: tools.wallRun })
      return
    case 'place-opening':
      handleOpeningKey({
        ...run,
        event,
        graph: tools.graph,
        placementType: tools.placementType,
        setPlacementRefusal: tools.setPlacementRefusal,
      })
      return
    case 'dimension':
      handleDimensionKey({
        ...run,
        event,
        toolState: tools.dimensionState,
        setToolState: tools.setDimensionState,
      })
      return
    case 'place-furniture':
      handleFurnitureKey({ ...run, event, armed: tools.armed, rotation: tools.rotation })
      return
    case 'place-stair':
      handleStairKey({ ...run, event, setPlacementRefusal: tools.setPlacementRefusal })
      return
    default:
      return
  }
}

// The placement values the opening, furniture, and stair branches read, with the optional
// deps defaulted and the placement notice setter taken from the opening-tool
// context. Memoized so the keydown listener is only reinstalled when one of them
// actually changes.
function usePlacementDeps(deps: PlanAuthoringDeps): AuthoringPlacementDeps {
  const { setPlacementRefusal } = useOpeningTool()
  const { graph, placementType } = deps
  const armed = deps.armed ?? null
  const rotation = deps.rotation ?? 0
  return useMemo(
    () => ({ graph, placementType, armed, rotation, setPlacementRefusal }),
    [graph, placementType, armed, rotation, setPlacementRefusal],
  )
}

// Keyboard runs and their announcement do not outlive the tool and the floor
// they began under. The setters and the callback are stable, so the effects that
// discard them run on a change of tool or floor and one time at mount, where they
// change nothing.

// A measurement left open would continue, unseen, when the tool is armed again or
// on the other floor. `useDiscardPointerMeasurement` does the same for the pointer
// measurement, and `useWallRun` ends the one wall run both inputs share.
function useDiscardKeyboardRuns(
  { tool, activeFloorId }: RunScope,
  setDimensionState: (state: DimensionToolState) => void,
): void {
  useEffect(() => {
    setDimensionState(IDLE_DIMENSION_TOOL)
  }, [tool, activeFloorId, setDimensionState])
}

function useAuthoringFeedback({ tool, activeFloorId, wallRun }: RunScope & { wallRun: WallRun }) {
  const [announcement, setAnnouncement] = useState('')
  const [wallNotice, setWallNotice] = useState<WallDrawNotice>()
  const reportWallDraw = useCallback((note: string | undefined) => {
    setWallNotice((last) => (note ? { text: note, attempt: (last?.attempt ?? 0) + 1 } : undefined))
    setAnnouncement(note ?? '')
  }, [])
  const clearAnnouncement = useCallback(() => setAnnouncement(''), [])
  useEffect(() => reportWallDraw(undefined), [tool, activeFloorId, reportWallDraw])
  // A refused Backspace leaves the run state as it is, so a new state means that its reason may no
  // longer be true. An overlap note arrives together with a new state, so it stays.
  useEffect(() => {
    setWallNotice((last) => (last?.text === NEWER_CHANGE_REASON ? undefined : last))
    setAnnouncement((last) => (last === NEWER_CHANGE_REASON ? '' : last))
  }, [wallRun.state])
  return { announcement, wallNotice, reportWallDraw, clearAnnouncement, setAnnouncement }
}

// After a corner is placed by either input, the keyboard candidate sits on it, so
// Enter right away lands on the draw-from corner and ends the run.
function useCandidateFollowsWallCorner(
  wallRun: WallRun,
  setCandidate: (point: Point) => void,
): void {
  const corner = drawingVertex(wallRun.state)
  useEffect(() => {
    if (corner !== undefined) {
      setCandidate(corner)
    }
  }, [corner, setCandidate])
}

/**
 * Binds the creative-tool authoring keystrokes to the window. While the
 * draw-wall, dimension, place-opening, place-furniture, or place-stair tool is
 * active, arrow keys nudge a keyboard-reachable candidate point by a grid step and
 * Enter drops a wall vertex, a dimension endpoint, an opening, the armed furniture,
 * or a stair at the candidate by dispatching the same commands the pointer path dispatches. Inert
 * under any other tool and ignored while a form control is focused, mirroring the
 * selection and furniture keyboard hooks.
 */
export function usePlanAuthoring(deps: PlanAuthoringDeps): PlanAuthoringResult {
  const { session, selection, tool, activeFloorId, wallRun } = deps
  const placement = usePlacementDeps(deps)
  const [candidate, setCandidate] = useState<Point>(ORIGIN)
  const [dimensionToolState, setDimensionToolState] =
    useState<DimensionToolState>(IDLE_DIMENSION_TOOL)
  const feedback = useAuthoringFeedback(deps)
  const { setAnnouncement, reportWallDraw } = feedback
  useDiscardKeyboardRuns(deps, setDimensionToolState)
  useCandidateFollowsWallCorner(wallRun, setCandidate)
  useClaimBackspaceWhile(tool === 'draw-wall', () => wallRun.state.phase === 'drawing')

  useEffect(() => {
    if (!isAuthoringTool(tool)) {
      return undefined
    }
    const run = { session, selection, activeFloorId, candidate, setCandidate, setAnnouncement }
    return listenForAuthoringKeys(
      buildAuthoringTools({ ...run, reportWallDraw }, tool, {
        wallRun,
        dimension: { state: dimensionToolState, setState: setDimensionToolState },
        placement,
      }),
    )
  }, [
    session,
    selection,
    tool,
    activeFloorId,
    candidate,
    wallRun,
    dimensionToolState,
    reportWallDraw,
    setAnnouncement,
    placement,
  ])

  return { candidate, ...feedback }
}
