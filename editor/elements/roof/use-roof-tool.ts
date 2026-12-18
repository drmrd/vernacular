import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  type PointerEvent,
  type RefObject,
} from 'react'
import {
  addRoofs,
  rectangleRoof,
  resolvePeriod,
  roofPresetFor,
  ROOF_KIND_ID,
  snapToOutlines,
  type Point,
  type RoofRectangle,
} from '../../../core'
import { useActiveFloorId, useEditorSession, useSceneGraph, useSelection } from '../../../bridge'
import { eventToWorld, PRIMARY_BUTTON } from '../../plan/plan-pointer'
import { useOptionalSnapPreferences } from '../../plan/snap-preferences-context'
import { useViewport } from '../../plan/viewport-context'
import { useViewOverlay } from '../../viewport/view-overlay-context'
import type { ToolPointerHandlers } from '../../tools/tool-entry'
import { useToolFeedback, type ToolFeedback } from '../../tools/tool-feedback-context'
import { advanceCorners, outlineTo, type RoofCorner, type RoofCorners } from './roof-corners'
import { isRoofCoveredOnFloor } from './roof-covered-on-floor'
import {
  COVERED_RECTANGLE_SENTENCE,
  RECTANGLE_REFUSAL_SENTENCE,
  ROOF_PLACED_SENTENCE,
} from './roof-tool-messages'
import { useRoofToolKeys } from './use-roof-tool-keys'

const PLAN_ORIGIN: Point = { x: 0, y: 0 }

type PlanPointerEvent = PointerEvent<HTMLCanvasElement>

/** The outer faces of the walls of the floor's rooms: the lines a corner snaps to. */
function useOuterOutlines(floorId: string | null): readonly (readonly Point[])[] {
  const graph = useSceneGraph()
  return useMemo(
    () =>
      graph.rooms
        .filter((room) => room.floorId === floorId)
        .map((room) => room.outerPolygon ?? room.polygon),
    [graph, floorId],
  )
}

/** The corner a point sets, snapped to a wall face within the snap radius when snapping is on. */
function useCornerSnap(floorId: string | null): (raw: Point) => RoofCorner {
  const outlines = useOuterOutlines(floorId)
  const { viewport } = useViewport()
  const preferences = useOptionalSnapPreferences()
  return (raw) => {
    if (!preferences.enabled) return { point: raw }
    return snapToOutlines(raw, outlines, preferences.pixelRadius / viewport.scale) ?? { point: raw }
  }
}

/**
 * A sentence shown from outside the plan, such as by "Cover this story" in the tool rail, drops the
 * first corner. The returned `show` records what the plan hook shows, so a raised attempt with other
 * feedback came from elsewhere. Only a raised attempt counts, because `moveOutline` replaces the
 * feedback without one. The check runs in the layout phase of the commit, before any event can
 * change what the hook last showed.
 */
function useDropFirstCornerOnFeedbackShownElsewhere(
  firstRef: RefObject<RoofCorner | undefined>,
): (feedback: ToolFeedback) => void {
  const { feedback, attempt, show } = useToolFeedback()
  const shownRef = useRef<ToolFeedback | undefined>(undefined)
  const feedbackRef = useRef(feedback)
  feedbackRef.current = feedback
  useLayoutEffect(() => {
    // Transient feedback never stands while a first corner is set, so a `show({})` batched with
    // `moveOutline` cannot drop a corner.
    if (feedbackRef.current !== shownRef.current) firstRef.current = undefined
  }, [attempt, firstRef])
  return useCallback(
    (shown) => {
      shownRef.current = shown
      show(shown)
    },
    [show],
  )
}

/**
 * The first corner and the keyboard candidate, which starts at the plan origin. The effect runs at
 * mount, where it replaces the provider's feedback with the candidate before any corner exists,
 * and again on each change of floor, which drops the first corner along with its outline. Feedback
 * shown from elsewhere drops the first corner too.
 */
function useRoofCorners(floorId: string | null): RoofCorners {
  const firstRef = useRef<RoofCorner | undefined>(undefined)
  const candidateRef = useRef<Point>(PLAN_ORIGIN)
  const showRecorded = useDropFirstCornerOnFeedbackShownElsewhere(firstRef)
  const showWithCandidate = useCallback(
    (feedback: ToolFeedback) => showRecorded({ ...feedback, candidate: candidateRef.current }),
    [showRecorded],
  )
  const drop = useCallback(
    (feedback: ToolFeedback = {}) => {
      firstRef.current = undefined
      showWithCandidate(feedback)
    },
    [showWithCandidate],
  )
  useEffect(drop, [floorId, drop])
  return {
    first: () => firstRef.current,
    setFirst: (corner) => {
      firstRef.current = corner
    },
    candidate: () => candidateRef.current,
    setCandidate: (point) => {
      candidateRef.current = point
    },
    show: showWithCandidate,
    drop,
  }
}

/**
 * Roof lines go on when the tool mounts, which is when it is chosen; a later toggle off is kept.
 * Setting rather than toggling keeps the effect idempotent when StrictMode runs it twice.
 */
function useShowRoofLinesOnArming(): void {
  const overlay = useViewOverlay()
  const overlayRef = useRef(overlay)
  overlayRef.current = overlay
  useEffect(() => {
    overlayRef.current.setShowRoofLines(true)
  }, [])
}

/** Two primary presses, or two Enters at the keyboard candidate, draw a hip roof on their rectangle. */
export function useRoofTool(): ToolPointerHandlers {
  const session = useEditorSession()
  const selection = useSelection()
  const floorId = useActiveFloorId()
  const { feedback, moveOutline } = useToolFeedback()
  const { viewport } = useViewport()
  const snapCorner = useCornerSnap(floorId)
  const corners = useRoofCorners(floorId)
  useShowRoofLinesOnArming()
  const cornerAt = (event: PlanPointerEvent) => snapCorner(eventToWorld(event, viewport))

  function placeRoof(rectangle: RoofRectangle, targetFloorId: string): void {
    const project = session.getProject()
    const { pitch, overhang } = roofPresetFor(resolvePeriod(project, targetFloorId))
    const roof = rectangleRoof(rectangle, { pitch, overhang })
    if (roof === undefined) {
      corners.show({ notice: RECTANGLE_REFUSAL_SENTENCE })
      return
    }
    if (isRoofCoveredOnFloor(project, targetFloorId, roof)) {
      corners.show({ notice: COVERED_RECTANGLE_SENTENCE })
      return
    }
    session.dispatch(addRoofs(targetFloorId, [roof]))
    selection.setSelection([{ kind: ROOF_KIND_ID, id: roof.id }])
    corners.drop({ announcement: ROOF_PLACED_SENTENCE, transient: true })
  }

  useRoofToolKeys(corners, { floorId, snap: snapCorner, place: placeRoof })

  function onPointerDown(event: PlanPointerEvent): void {
    if (event.button !== PRIMARY_BUTTON || floorId === null) return
    const rectangle = advanceCorners(corners, cornerAt(event))
    if (rectangle === undefined) corners.show({})
    else placeRoof(rectangle, floorId)
  }

  function onPointerMove(event: PlanPointerEvent): void {
    // Two pointer moves before a re-render can both clear; the second empty show speaks nothing.
    if (feedback.transient) corners.show({})
    const outline = outlineTo(corners, cornerAt(event))
    if (outline !== undefined) moveOutline(outline)
  }

  return { onPointerDown, onPointerMove }
}
