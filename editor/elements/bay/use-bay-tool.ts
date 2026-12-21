import { useCallback, useEffect, useRef } from 'react'
import {
  addBay,
  bayFacets,
  placeBay,
  type Bay,
  type BayPlacement,
  type Floor,
  type Point,
  type Wall,
} from '../../../core'
import { useActiveFloorId, useEditorSession } from '../../../bridge'
import type { PlanGestureInput } from '../../plan/plan-gesture'
import { usePlanGesture } from '../../plan/use-plan-gesture'
import { useViewport } from '../../plan/viewport-context'
import type { ToolPointerHandlers } from '../../tools/tool-entry'
import { useToolFeedback } from '../../tools/tool-feedback-context'
import { useBayToolChoice } from './bay-tool-choice'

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

/** The bay of the chosen type and preset that a point places on the active floor. */
function useBayAt(): BayAt {
  const session = useEditorSession()
  const floorId = useActiveFloorId()
  const { type, preset } = useBayToolChoice()
  return useCallback(
    (point) => {
      const floor = session.getProject().floors.find((candidate) => candidate.id === floorId)
      return floor && { floor, placement: placeBay(floor, point, { type, preset }) }
    },
    [session, floorId, type, preset],
  )
}

/** The ghost of the bay that a press at the pointer places, drawn again when the choice changes. */
function useBayGhost(bayAt: BayAt): (point: Point) => void {
  const { moveOutline } = useToolFeedback()
  const pointerRef = useRef<Point | null>(null)

  const redraw = useCallback((): void => {
    if (pointerRef.current === null) return
    const found = bayAt(pointerRef.current)
    const bay = found?.placement.bay
    const hostWall = found?.floor.walls.find((wall) => wall.id === bay?.hostWallId)
    if (bay && hostWall) moveOutline(bayCorners(bay, hostWall))
  }, [bayAt, moveOutline])

  useEffect(redraw, [redraw])

  return (point) => {
    pointerRef.current = point
    redraw()
  }
}

/**
 * One primary press places a bay of the chosen type and preset on the nearest wall of the active
 * floor. The ghost shows the bay a press would place.
 */
export function useBayTool(): ToolPointerHandlers {
  const session = useEditorSession()
  const { viewport } = useViewport()
  const bayAt = useBayAt()
  const followPointer = useBayGhost(bayAt)

  function placeAt(point: Point): void {
    const found = bayAt(point)
    const bay = found?.placement.bay
    if (found && bay) session.dispatch(addBay(found.floor.id, bay))
  }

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
  }
}
