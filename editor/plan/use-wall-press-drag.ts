import { useEffect, useRef } from 'react'
import type { Point } from '../../core'
import { usePlanDrag, type PlanDragHandlers } from './use-plan-drag'
import type { CanvasPointerEvent } from './use-plan-gesture'
import type { WallRun } from './use-wall-run'
import type { Viewport } from './viewport'
import { repeatsDrawingVertex } from './wall-tool'

type ReportWallDraw = (note: string | undefined) => void

export interface WallPressDragDeps {
  viewport: Viewport
  wallRun: WallRun
  // The snapped point that a click at this point would place.
  resolve: (at: Point) => Point
}

export interface WallPressDrag extends Omit<PlanDragHandlers, 'onPointerUp'> {
  onPointerUp: (event: CanvasPointerEvent, reportWallDraw?: ReportWallDraw) => void
}

/**
 * A wall-tool press that travels past the click threshold places a second corner where
 * it is released. The press itself places its corner through the click path, so a drag
 * from A to B draws one wall from A to B and leaves the run open at B. A canceled pointer
 * places nothing, and the corner of the press stays.
 */
export function useWallPressDrag({ viewport, wallRun, resolve }: WallPressDragDeps): WallPressDrag {
  const reportRef = useRef<ReportWallDraw | undefined>(undefined)
  const { letGo, handlers } = usePlanDrag<Point>({
    viewport,
    grab: (press) => press,
    drop: (_press, at) => {
      const corner = resolve(at)
      if (repeatsDrawingVertex(wallRun.state, corner)) {
        return
      }
      const outcome = wallRun.placeCorner(corner)
      if (outcome.placedSegment) {
        reportRef.current?.(outcome.note)
      }
    },
  })

  // A run that ends, or is reset by a floor or tool change, takes its pending press with it.
  const { phase } = wallRun.state
  useEffect(() => {
    if (phase !== 'drawing') {
      letGo()
    }
  }, [letGo, phase])

  return {
    ...handlers,
    onPointerUp: (event, reportWallDraw) => {
      reportRef.current = reportWallDraw
      handlers.onPointerUp(event)
    },
  }
}
