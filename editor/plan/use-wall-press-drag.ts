import { useCallback, useRef, type PointerEvent } from 'react'
import type { Point } from '../../core'
import type { ToolId } from '../tools/active-tool-context'
import type { WallRun } from './use-wall-run'
import type { ScreenPoint } from './viewport'
import { pressBecameDrag } from './wall-press-gesture'

const PRIMARY_BUTTON = 0
const NO_BUTTONS = 0

type CanvasPointerEvent = PointerEvent<HTMLCanvasElement>

export interface WallPressDragDeps {
  tool: ToolId
  wallRun: WallRun
  // The snapped world point a click at this event would place.
  resolve: (event: CanvasPointerEvent) => Point
}

export interface WallPressDrag {
  onPress: (event: CanvasPointerEvent) => void
  onMove: (event: CanvasPointerEvent) => void
  onRelease: (
    event: CanvasPointerEvent,
    reportWallDraw?: (note: string | undefined) => void,
  ) => void
}

interface PendingPress {
  origin: ScreenPoint
  dragging: boolean
}

/**
 * A wall-tool press that travels past the click threshold places a second corner where
 * it is released. The press itself places its corner through the click path, so a drag
 * from A to B draws one wall from A to B and leaves the run open at B.
 */
export function useWallPressDrag({ tool, wallRun, resolve }: WallPressDragDeps): WallPressDrag {
  const pressRef = useRef<PendingPress | null>(null)

  const onPress = useCallback(
    (event: CanvasPointerEvent) => {
      if (tool === 'draw-wall' && event.button === PRIMARY_BUTTON) {
        pressRef.current = {
          origin: { x: event.clientX, y: event.clientY },
          dragging: false,
        }
      }
    },
    [tool],
  )

  const onMove = useCallback((event: CanvasPointerEvent) => {
    const press = pressRef.current
    if (press && !press.dragging && event.buttons !== NO_BUTTONS) {
      press.dragging = pressBecameDrag(press.origin, { x: event.clientX, y: event.clientY })
      // Capturing at the drag rather than the press leaves a plain click untouched.
      if (press.dragging) {
        event.currentTarget.setPointerCapture(event.pointerId)
      }
    }
  }, [])

  const onRelease = useCallback<WallPressDrag['onRelease']>(
    (event, reportWallDraw) => {
      const press = pressRef.current
      pressRef.current = null
      if (press?.dragging) {
        const outcome = wallRun.placeCorner(resolve(event))
        if (outcome.placedSegment) {
          reportWallDraw?.(outcome.note)
        }
      }
    },
    [wallRun, resolve],
  )

  return { onPress, onMove, onRelease }
}
