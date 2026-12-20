import { useEffect, useRef, type PointerEvent } from 'react'
import {
  addRoofs,
  rectangleRoof,
  resolvePeriod,
  roofPresetFor,
  ROOF_KIND_ID,
  type RoofRectangle,
} from '../../../core'
import { useActiveFloorId, useEditorSession, useSelection } from '../../../bridge'
import { eventToWorld, PRIMARY_BUTTON } from '../../plan/plan-pointer'
import { useViewport } from '../../plan/viewport-context'
import { useViewOverlay } from '../../viewport/view-overlay-context'
import type { ToolPointerHandlers } from '../../tools/tool-entry'
import { useToolFeedback } from '../../tools/tool-feedback-context'
import { advanceCorners, outlineTo } from '../../plan/rectangle-corners'
import { useRectangleToolKeys } from '../../plan/use-rectangle-tool-keys'
import { useCornerSnap, useRectangleCorners } from '../../plan/use-rectangle-corners'
import { isRoofCoveredOnFloor } from './roof-covered-on-floor'
import {
  CORNER_CLEARED_SENTENCE,
  cornerSetSentence,
  COVERED_RECTANGLE_SENTENCE,
  RECTANGLE_REFUSAL_SENTENCE,
  ROOF_PLACED_SENTENCE,
} from './roof-tool-messages'

type PlanPointerEvent = PointerEvent<HTMLCanvasElement>

const ROOF_KEYS = {
  sentences: { cleared: CORNER_CLEARED_SENTENCE, cornerSet: cornerSetSentence },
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
  const corners = useRectangleCorners(floorId)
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

  useRectangleToolKeys(corners, { ...ROOF_KEYS, floorId, snap: snapCorner, place: placeRoof })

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
