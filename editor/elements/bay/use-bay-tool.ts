import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react'
import {
  addBay,
  BAY_KIND_ID,
  bayFacets,
  distanceToSegment,
  pathEnd,
  pathStart,
  placeBay,
  wallPath,
  type Bay,
  type BayPlacement,
  type Floor,
  type Point,
  type Wall,
} from '../../../core'
import { useActiveFloorId, useEditorSession, useSelection } from '../../../bridge'
import { candidateSentence } from '../../plan/keyboard-candidate'
import type { PlanGestureInput } from '../../plan/plan-gesture'
import { usePlanGesture } from '../../plan/use-plan-gesture'
import { useSnapRadiusMm } from '../../plan/use-snap-radius'
import { useViewport } from '../../plan/viewport-context'
import type { ToolPointerHandlers } from '../../tools/tool-entry'
import { useToolFeedback } from '../../tools/tool-feedback-context'
import {
  BAY_FLIPPED_BACK_SENTENCE,
  BAY_FLIPPED_SENTENCE,
  BAY_GOES_ON_A_WALL_SENTENCE,
  BAY_PLACED_SENTENCE,
} from './bay-tool-messages'
import { useBayToolChoice } from './bay-tool-choice'
import { useBayToolKeys } from './use-bay-tool-keys'

const PLAN_ORIGIN: Point = { x: 0, y: 0 }

interface BayOnFloor {
  readonly floor: Floor
  readonly placement: BayPlacement
}

type BayAt = (point: Point) => BayOnFloor | undefined

/** The corners of the bay at its centerlines, from where it leaves the wall to where it meets it. */
function bayCorners(bay: Bay, hostWall: Wall): Point[] {
  const facets = bayFacets(bay, hostWall)
  return [...facets.map((facet) => facet.start), ...facets.slice(-1).map((facet) => facet.end)]
}

/** How far a point lies from the nearer face of the wall, or 0 inside the wall. */
function distanceFromWall(point: Point, wall: Wall): number {
  const path = wallPath(wall)
  const centerlineDistance = distanceToSegment(point, pathStart(path), pathEnd(path))
  return Math.max(0, centerlineDistance - wall.thickness / 2)
}

/**
 * The bay of the chosen type and preset that a point places on the active floor, on the other side
 * of the wall when it is flipped. A point farther than the snap radius from every wall reaches
 * none, as if the floor had no wall.
 */
function useBayAt(flipped: boolean): BayAt {
  const session = useEditorSession()
  const floorId = useActiveFloorId()
  const reachMm = useSnapRadiusMm()
  const { type, preset } = useBayToolChoice()
  return useCallback(
    (point) => {
      const floor = session.getProject().floors.find((candidate) => candidate.id === floorId)
      if (floor === undefined) return undefined
      const placement = placeBay(floor, point, { type, preset, flipped })
      const hostWall = floor.walls.find((wall) => wall.id === placement.bay?.hostWallId)
      const isInReach = hostWall !== undefined && distanceFromWall(point, hostWall) <= reachMm
      return { floor, placement: isInReach ? placement : { refusal: 'no-wall' } }
    },
    [session, floorId, reachMm, type, preset, flipped],
  )
}

interface BayGhost {
  /** The point the arrow keys move and Enter places at. */
  readonly candidateRef: MutableRefObject<Point>
  /** Makes a point the candidate and has the ghost follow it, announcing it. */
  readonly moveCandidate: (point: Point) => void
  readonly followPointer: (point: Point) => void
  /** Takes the ghost away, with what the tool said. */
  readonly leavePlan: () => void
}

/**
 * The ghost of the bay that a press at the followed point places, drawn again when the choice
 * changes. It follows whichever of the pointer and the candidate moved last.
 */
function useBayGhost(bayAt: BayAt): BayGhost {
  const { feedback, show, moveOutline, clear } = useToolFeedback()
  const candidateRef = useRef<Point>(PLAN_ORIGIN)
  const followedRef = useRef<Point | null>(null)

  const redraw = useCallback((): void => {
    if (followedRef.current === null) return
    const found = bayAt(followedRef.current)
    const bay = found?.placement.bay
    const hostWall = found?.floor.walls.find((wall) => wall.id === bay?.hostWallId)
    moveOutline(bay && hostWall ? bayCorners(bay, hostWall) : null)
  }, [bayAt, moveOutline])

  useEffect(redraw, [redraw])

  function moveCandidate(point: Point): void {
    candidateRef.current = point
    followedRef.current = point
    show({ candidate: point, announcement: candidateSentence(point) })
    redraw()
  }

  function followPointer(point: Point): void {
    followedRef.current = point
    if (feedback.transient) show({})
    redraw()
  }

  function leavePlan(): void {
    followedRef.current = null
    clear()
  }

  return { candidateRef, moveCandidate, followPointer, leavePlan }
}

/**
 * One primary press places a bay of the chosen type and preset on the nearest wall of the active
 * floor, and selects it. The arrow keys move the candidate and Enter places at it. F flips the bay
 * to the other side of the wall until a bay is placed or the tool is left. The ghost shows the bay
 * a press would place.
 */
export function useBayTool(): ToolPointerHandlers {
  const session = useEditorSession()
  const selection = useSelection()
  const { show } = useToolFeedback()
  const { viewport } = useViewport()
  const floorId = useActiveFloorId()
  const [flipped, setFlipped] = useState(false)
  const bayAt = useBayAt(flipped)
  const { candidateRef, moveCandidate, followPointer, leavePlan } = useBayGhost(bayAt)

  function placeAt(point: Point): void {
    const found = bayAt(point)
    if (found === undefined) return
    const { bay, refusal } = found.placement
    if (bay === undefined) return show({ notice: BAY_GOES_ON_A_WALL_SENTENCE })
    if (refusal !== undefined) return show({ notice: refusal })
    const outcome = session.dispatch(addBay(found.floor.id, bay))
    if (outcome.status === 'rejected') return show({ notice: outcome.rejection.message })
    selection.setSelection([{ kind: BAY_KIND_ID, id: bay.id }])
    setFlipped(false)
    show({ announcement: BAY_PLACED_SENTENCE, transient: true })
  }

  function flip(): void {
    const isFlipped = !flipped
    setFlipped(isFlipped)
    show({ announcement: isFlipped ? BAY_FLIPPED_SENTENCE : BAY_FLIPPED_BACK_SENTENCE })
  }

  useBayToolKeys({ candidateRef, moveCandidate, placeAt, flip, canPlace: floorId !== null })

  function onInput(input: PlanGestureInput): void {
    if (input.type === 'press') placeAt(input.at)
    if (input.type === 'move') followPointer(input.at)
  }

  const gesture = usePlanGesture({ viewport, onInput })
  return {
    onPointerDown: gesture.onPointerDown,
    onPointerMove: gesture.onPointerMove,
    onPointerUp: gesture.onPointerUp,
    onPointerCancel: gesture.onPointerCancel,
    onPointerLeave: leavePlan,
  }
}
