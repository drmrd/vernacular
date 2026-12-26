import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { HistoryEntry, Point } from '../../core'
import type { EditorSession } from '../../bridge'
import type { ToolId } from '../tools/active-tool-context'
import { dispatchWallVertex } from './dispatch-wall-vertex'
import {
  liveLine,
  withCorner,
  withoutLastCorner,
  type RunLine,
  type WallRunRecord,
} from './wall-run-record'
import { IDLE_WALL_TOOL, type WallToolState } from './wall-tool'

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
  // Backspace. Changes nothing and returns false when another change is newer than the last
  // wall of the run.
  stepBack: () => boolean
  // True when a run was open.
  cancel: () => boolean
}

export interface WallRunDeps {
  session: EditorSession
  tool: ToolId
  activeFloorId: string | null
}

const NO_CORNER: WallCornerOutcome = { placedSegment: false, ended: false, note: undefined }

type Line = RunLine<HistoryEntry>
type RunRecord = WallRunRecord<HistoryEntry>

const NO_RUN: RunRecord = []

type RunPlace = Pick<WallRunDeps, 'session' | 'activeFloorId'>

function runFloorId({ session, activeFloorId }: RunPlace): string | undefined {
  return activeFloorId ?? session.getProject().floors[0]?.id
}

function liveLineIn(record: RunRecord, place: RunPlace): Line | undefined {
  const floorId = runFloorId(place)
  const floor = place.session.getProject().floors.find(({ id }) => id === floorId)
  return liveLine(record, (wallId) => floor?.walls.some(({ id }) => id === wallId) ?? false)
}

function toolStateOf(live: Line | undefined): WallToolState {
  return live === undefined
    ? IDLE_WALL_TOOL
    : { phase: 'drawing', vertices: live.map(({ point }) => point) }
}

/** The record of the run, and its live line as the document has it at the moment of the call. */
interface LiveRun {
  live: () => Line | undefined
  record: () => RunRecord
  keep: (record: RunRecord) => void
}

/**
 * The run state for the render, and the run itself, readable synchronously so two
 * corners placed before a re-render still form one run. Each change of the session can
 * take a wall of the run away or bring one back, so the state is worked out again then.
 * The run ends, keeping its walls, whenever the tool or the floor changes: a run that
 * outlived either would continue, with a stale rubber band, as soon as the tool is armed
 * again or on the other floor.
 */
function useLiveRun({ session, tool, activeFloorId }: WallRunDeps) {
  const [state, setState] = useState<WallToolState>(IDLE_WALL_TOOL)
  const latestRecord = useRef<RunRecord>(NO_RUN)
  const run = useMemo((): LiveRun => {
    const live = () => liveLineIn(latestRecord.current, { session, activeFloorId })
    return {
      live,
      record: () => latestRecord.current,
      keep: (record) => {
        latestRecord.current = record
        setState(toolStateOf(live()))
      },
    }
  }, [session, activeFloorId])
  useEffect(() => session.subscribe(() => run.keep(run.record())), [session, run])
  useEffect(() => run.keep(NO_RUN), [tool, run])
  return { state, run }
}

function usePlaceCorner(
  run: LiveRun,
  { session, activeFloorId }: WallRunDeps,
): WallRun['placeCorner'] {
  return useCallback(
    (point) => {
      const floorId = runFloorId({ session, activeFloorId })
      if (floorId === undefined) {
        return NO_CORNER
      }
      const live = run.live()
      const result = dispatchWallVertex({ session, toolState: toolStateOf(live) }, point, floorId)
      const ended = result.state.phase === 'idle'
      run.keep(ended ? NO_RUN : withCorner(run.record(), live, { point, wall: result.added }))
      return { placedSegment: (result.commands?.length ?? 0) > 0, ended, note: result.note }
    },
    [session, activeFloorId, run],
  )
}

/**
 * Takes the wall of the last corner back as a step of its own. The session does that only while the
 * step of the wall is the newest one that stands, so the run never takes back somebody else's work.
 * The record stays as it is: without its wall, the line is no longer the live one.
 */
function useStepBack(run: LiveRun, session: EditorSession): WallRun['stepBack'] {
  return useCallback(() => {
    const live = run.live()
    const wall = live?.at(-1)?.wall
    if (wall?.step !== undefined) {
      return session.revert(wall.step).status === 'applied'
    }
    if (live !== undefined && wall === undefined) {
      run.keep(withoutLastCorner(run.record(), live))
    }
    return true
  }, [run, session])
}

/**
 * Owns one wall run for both inputs. A placed corner anchors the run or commits the
 * part of its segment that no wall covers yet; Backspace steps that segment back.
 * The run is as long as its walls: its live end is found from the document, so an undo
 * takes the run back one corner and a redo brings the corner back.
 */
export function useWallRun(deps: WallRunDeps): WallRun {
  const { state, run } = useLiveRun(deps)
  const placeCorner = usePlaceCorner(run, deps)
  const stepBack = useStepBack(run, deps.session)

  const finish = useCallback(() => run.keep(NO_RUN), [run])

  const cancel = useCallback(() => {
    const wasDrawing = run.live() !== undefined
    run.keep(NO_RUN)
    return wasDrawing
  }, [run])

  // One object per run state, so the keydown listener that lists it is not
  // reinstalled on every render.
  return useMemo(
    () => ({ state, placeCorner, finish, stepBack, cancel }),
    [state, placeCorner, finish, stepBack, cancel],
  )
}
