import { useEffect, useRef } from 'react'
import { useActiveFloorId } from '../../../bridge'
import { useRectangleCorners } from '../../plan/use-rectangle-corners'
import { useRectangleTool } from '../../plan/use-rectangle-tool'
import type { ToolPointerHandlers } from '../../tools/tool-entry'
import { useViewOverlay } from '../../viewport/view-overlay-context'
import { rectangleRoofRequest } from './roof-request'
import { CORNER_CLEARED_SENTENCE, cornerSetSentence, NO_FLOOR_SENTENCE } from './roof-tool-messages'
import { useRoofToolShape } from './roof-tool-shape-context'
import { usePlaceBuiltRoof } from './use-place-built-roof'
import { useRoofOutlineTool } from './use-roof-outline-tool'

const RECTANGLE_SENTENCES = {
  noFloor: NO_FLOOR_SENTENCE,
  cornerSet: cornerSetSentence,
  cleared: CORNER_CLEARED_SENTENCE,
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

/**
 * In Rectangle, two primary presses, or two Enters at the candidate, draw a hip roof on their
 * rectangle. In Corners, presses and Enters set the outline's corners, and one on the first or last
 * corner closes the outline into a hip roof. The two shapes share the candidate.
 */
export function useRoofTool(): ToolPointerHandlers {
  const floorId = useActiveFloorId()
  const { shape } = useRoofToolShape()
  const corners = useRectangleCorners(floorId, shape)
  const placeBuiltRoof = usePlaceBuiltRoof()
  useShowRoofLinesOnArming()
  const rectangleTool = useRectangleTool(corners, {
    armed: shape === 'rectangle',
    floorId,
    sentences: RECTANGLE_SENTENCES,
    place: (rectangle, targetFloorId) =>
      placeBuiltRoof(rectangleRoofRequest(rectangle), targetFloorId),
  })
  const outlineTool = useRoofOutlineTool(corners, {
    armed: shape === 'corners',
    floorId,
    placeBuiltRoof,
  })
  return shape === 'corners' ? outlineTool : rectangleTool
}
