import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import { snapToOutlines, type Point } from '../../core'
import { useSceneGraph } from '../../bridge'
import { useToolFeedback, type ToolFeedback } from '../tools/tool-feedback-context'
import type { OutlineCorner, OutlineCorners } from './outline-corners'
import { useSnapToleranceMm } from './use-snap-tolerance'
import type { ScreenPoint } from './viewport'

const PLAN_ORIGIN: Point = { x: 0, y: 0 }

/** The outer faces of the walls of the floor's rooms: the lines a corner snaps to. */
export function useOuterOutlines(floorId: string | null): readonly (readonly Point[])[] {
  const graph = useSceneGraph()
  return useMemo(
    () =>
      graph.rooms
        .filter((room) => room.floorId === floorId)
        .map((room) => room.outerPolygon ?? room.polygon),
    [graph, floorId],
  )
}

/**
 * The corner a point sets, snapped to a wall face or to one of the tool's own outlines within the
 * snap radius when snapping is on.
 */
export function useCornerSnap(
  floorId: string | null,
  ownOutlines: readonly (readonly Point[])[] = [],
): (raw: Point) => OutlineCorner {
  const outlines = useOuterOutlines(floorId)
  const toleranceMm = useSnapToleranceMm()
  return (raw) => {
    if (toleranceMm === undefined) return { point: raw }
    return snapToOutlines(raw, [...outlines, ...ownOutlines], toleranceMm) ?? { point: raw }
  }
}

/**
 * A sentence shown from outside the plan, such as by "Cover this story" in the tool rail, drops the
 * corners set. The returned `show` records what the plan hook shows, so a raised attempt with other
 * feedback came from elsewhere. Only a raised attempt counts, because `moveOutline` replaces the
 * feedback without one. The check runs in the layout phase of the commit, before any event can
 * change what the hook last showed.
 */
function useDropCornersOnFeedbackShownElsewhere(
  cornersRef: RefObject<OutlineCorner[]>,
): (feedback: ToolFeedback) => void {
  const { feedback, attempt, show } = useToolFeedback()
  const shownRef = useRef<ToolFeedback | undefined>(undefined)
  const feedbackRef = useRef(feedback)
  feedbackRef.current = feedback
  useLayoutEffect(() => {
    // Transient feedback never stands while a corner is set, so a `show({})` batched with
    // `moveOutline` cannot drop a corner.
    if (feedbackRef.current !== shownRef.current) cornersRef.current = []
  }, [attempt, cornersRef])
  return useCallback(
    (shown) => {
      shownRef.current = shown
      show(shown)
    },
    [show],
  )
}

function cornerListAccess(
  cornersRef: RefObject<OutlineCorner[]>,
): Pick<OutlineCorners, 'first' | 'all' | 'add' | 'removeLast'> {
  return {
    first: () => cornersRef.current[0],
    all: () => cornersRef.current,
    add: (corner) => {
      cornersRef.current = [...cornersRef.current, corner]
    },
    removeLast: () => {
      cornersRef.current = cornersRef.current.slice(0, -1)
    },
  }
}

/**
 * The candidate, where Enter sets a corner. The arrow keys step from its point, and Enter sets the
 * corner that the point snapped to.
 */
interface Candidate {
  readonly point: Point
  readonly corner?: OutlineCorner
  readonly followsPointer?: boolean
}

type CandidateAccess = Pick<
  OutlineCorners,
  | 'candidate'
  | 'setCandidate'
  | 'candidateCorner'
  | 'setCandidateCorner'
  | 'followPointer'
  | 'candidateFollowsPointer'
>

function candidateAccess(candidateRef: RefObject<Candidate>): CandidateAccess {
  return {
    candidate: () => candidateRef.current.point,
    setCandidate: (point, corner) => {
      candidateRef.current = { point, corner }
    },
    candidateCorner: () => candidateRef.current.corner,
    setCandidateCorner: (corner) => {
      candidateRef.current = { point: corner.point, corner }
    },
    followPointer: (corner) => {
      candidateRef.current = { point: corner.point, corner, followsPointer: true }
    },
    candidateFollowsPointer: () => candidateRef.current.followsPointer === true,
  }
}

/**
 * Keeps the last position of the pointer, to tell a move from an event that the browser sends while
 * the pointer rests.
 */
function usePointerRecord(): OutlineCorners['recordPointerAt'] {
  const positionRef = useRef<ScreenPoint | undefined>(undefined)
  return (position) => {
    const last = positionRef.current
    positionRef.current = position
    return last?.x !== position.x || last.y !== position.y
  }
}

interface OutlineCornersOptions {
  /** The shape of a tool that draws more than one. */
  readonly shape?: string
  /** Where the candidate starts. Absent: the plan origin. */
  readonly start?: Point | undefined
}

/**
 * The corners set so far, one to place a rectangle or the whole outline of a tool that draws by
 * corners, and the candidate. The effect runs at mount, where it replaces the provider's feedback
 * with the candidate before any corner exists, and again on each change of floor, or of the shape of
 * a tool that draws more than one, which drops the corners along with their outline and leaves the
 * candidate at its point, to snap again. Feedback shown from elsewhere drops the corners too.
 */
export function useOutlineCorners(
  floorId: string | null,
  { shape, start = PLAN_ORIGIN }: OutlineCornersOptions = {},
): OutlineCorners {
  const cornersRef = useRef<OutlineCorner[]>([])
  const candidateRef = useRef<Candidate>({ point: start })
  const { moveOutline } = useToolFeedback()
  const recordPointerAt = usePointerRecord()
  const showRecorded = useDropCornersOnFeedbackShownElsewhere(cornersRef)
  const showWithCandidate = useCallback(
    (feedback: ToolFeedback) =>
      showRecorded({ ...feedback, candidate: candidateRef.current.point }),
    [showRecorded],
  )
  const drop = useCallback(
    (feedback: ToolFeedback = {}) => {
      cornersRef.current = []
      showWithCandidate(feedback)
    },
    [showWithCandidate],
  )
  useEffect(() => {
    candidateRef.current = { point: candidateRef.current.point }
    drop()
  }, [floorId, shape, drop])
  return {
    ...cornerListAccess(cornersRef),
    ...candidateAccess(candidateRef),
    recordPointerAt,
    show: showWithCandidate,
    moveOutline: (outline) => moveOutline(outline, candidateRef.current.point),
    drop,
  }
}
