import { useCallback, useEffect, useRef, useState } from 'react'
import type { Point, SceneGraph } from '../../core'
import type { EditorSession } from '../../bridge'
import type { ToolId } from '../tools/active-tool-context'
import { dispatchWallVertex } from './dispatch-wall-vertex'
import {
  backspaceWallTool,
  cancelWallTool,
  finishWallTool,
  IDLE_WALL_TOOL,
  type WallToolState,
} from './wall-tool'

export interface WallCornerOutcome {
  // The corner drew a segment, whether or not it added a wall.
  placedSegment: boolean
  // The corner ended the run: the same point again, or a closed loop.
  ended: boolean
  // The overlap note for reportWallDraw.
  note: string | undefined
}

export interface WallRun {
  state: WallToolState
  placeCorner: (point: Point) => WallCornerOutcome
  finish: () => void
  // Backspace; refuses when the run no longer owns the newest change.
  stepBack: () => void
  // True when a run was open.
  cancel: () => boolean
}

export interface WallRunDeps {
  session: EditorSession
  tool: ToolId
  activeFloorId: string | null
}

const NO_CORNER: WallCornerOutcome = { placedSegment: false, ended: false, note: undefined }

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
  // One object for the hook's lifetime: both methods read the ref, so callbacks
  // that list it are never rebuilt.
  const ownership = useRef<HistoryOwnership>({
    markCommitted: () => {
      committedGraph.current = session.getSceneGraph()
    },
    ownsNewestChange: () =>
      committedGraph.current !== null && committedGraph.current === session.getSceneGraph(),
  })
  return ownership.current
}

/**
 * The run state, readable synchronously through a ref so two corners placed before
 * a re-render still form one run. The run ends, keeping its walls, whenever the
 * tool or the floor changes: a run that outlived either would continue, with a
 * stale rubber band, as soon as the tool is armed again or on the other floor.
 */
function useRunState(tool: ToolId, activeFloorId: string | null) {
  const [state, setState] = useState<WallToolState>(IDLE_WALL_TOOL)
  const live = useRef<WallToolState>(state)
  const setRun = useCallback((next: WallToolState) => {
    live.current = next
    setState(next)
  }, [])
  useEffect(() => {
    setRun(IDLE_WALL_TOOL)
  }, [tool, activeFloorId, setRun])
  return { state, live, setRun }
}

interface RunParts {
  session: EditorSession
  activeFloorId: string | null
  live: { current: WallToolState }
  setRun: (next: WallToolState) => void
  history: HistoryOwnership
  // By corner position: whether the segment ending at that corner added a wall.
  // Each placed segment overwrites its entry, so no earlier run's entry is read.
  addedWallAt: { current: boolean[] }
}

function usePlaceCorner(parts: RunParts): WallRun['placeCorner'] {
  const { session, activeFloorId, live, setRun, history, addedWallAt } = parts
  return useCallback(
    (point) => {
      const floorId = activeFloorId ?? session.getProject().floors[0]?.id
      if (floorId === undefined) {
        return NO_CORNER
      }
      const result = dispatchWallVertex({ session, toolState: live.current }, point, floorId)
      if (result.dispatched) {
        history.markCommitted()
      }
      const placedSegment = (result.commands?.length ?? 0) > 0
      if (placedSegment && result.state.phase === 'drawing') {
        addedWallAt.current[result.state.vertices.length - 1] = result.dispatched
      }
      setRun(result.state)
      return { placedSegment, ended: result.state.phase === 'idle', note: result.note }
    },
    [session, activeFloorId, live, setRun, history, addedWallAt],
  )
}

function useStepBack(parts: RunParts): WallRun['stepBack'] {
  const { session, live, setRun, history, addedWallAt } = parts
  return useCallback(() => {
    const current = live.current
    if (current.phase === 'drawing' && addedWallAt.current[current.vertices.length - 1]) {
      if (!history.ownsNewestChange()) {
        return
      }
      session.undo()
      // Claims whatever change is newest after the undo, without checking this run made it.
      history.markCommitted()
    }
    setRun(backspaceWallTool(current))
  }, [session, live, setRun, history, addedWallAt])
}

/**
 * Owns one wall run for both inputs. A placed corner anchors the run or commits the
 * part of its segment that no wall covers yet; Backspace steps that segment back.
 * Keeping the commit and the step-back together is what lets the run know whether
 * it still owns the newest entry in history.
 */
export function useWallRun({ session, tool, activeFloorId }: WallRunDeps): WallRun {
  const { state, live, setRun } = useRunState(tool, activeFloorId)
  const history = useHistoryOwnership(session)
  const addedWallAt = useRef<boolean[]>([])
  const parts = { session, activeFloorId, live, setRun, history, addedWallAt }
  const placeCorner = usePlaceCorner(parts)
  const stepBack = useStepBack(parts)

  const finish = useCallback(() => {
    setRun(finishWallTool(live.current).state)
  }, [live, setRun])

  const cancel = useCallback(() => {
    const wasDrawing = live.current.phase === 'drawing'
    setRun(cancelWallTool(live.current))
    return wasDrawing
  }, [live, setRun])

  return { state, placeCorner, finish, stepBack, cancel }
}
