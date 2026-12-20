import { useEffect, useRef } from 'react'
import { pointsCoincide, type Point, type RoofRectangle } from '../../../core'
import { useActiveFloorId, useSelection } from '../../../bridge'
import { useSnapRadiusMm } from '../../plan/use-snap-radius'
import { useViewOverlay } from '../../viewport/view-overlay-context'
import type { ToolPointerHandlers } from '../../tools/tool-entry'
import {
  advanceCorners,
  outlineTo,
  type RectangleCorner,
  type RectangleCorners,
} from '../../plan/rectangle-corners'
import { useCornerPointer } from '../../plan/use-corner-pointer'
import { useRectangleToolKeys } from '../../plan/use-rectangle-tool-keys'
import { useCornerSnap, useRectangleCorners } from '../../plan/use-rectangle-corners'
import { closingCorner, previewOutline } from './roof-outline-corners'
import { outlineRoofRequest, rectangleRoofRequest } from './roof-request'
import { CORNER_CLEARED_SENTENCE, cornerSetSentence, NO_FLOOR_SENTENCE } from './roof-tool-messages'
import { useRoofToolShape, type RoofToolShape } from './roof-tool-shape-context'
import { usePlaceBuiltRoof, type PlaceBuiltRoof } from './use-place-built-roof'
import { useRoofOutlineKeys } from './use-roof-outline-keys'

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

function pointerOutline(
  shape: RoofToolShape,
  corners: RectangleCorners,
  corner: RectangleCorner,
): Point[] | undefined {
  return shape === 'corners'
    ? previewOutline(corners.all(), corner.point)
    : outlineTo(corners, corner)
}

/** Places a hip roof on the rectangle two corners span, when they span one. */
function rectanglePlacer(
  corners: RectangleCorners,
  placeBuiltRoof: PlaceBuiltRoof,
): (rectangle: RoofRectangle, floorId: string) => void {
  return (rectangle, targetFloorId) => {
    if (pointsCoincide(rectangle.first, rectangle.second)) return corners.moveOutline([])
    placeBuiltRoof(rectangleRoofRequest(rectangle), targetFloorId)
  }
}

/**
 * Sets a corner of the outline for the pointer and the keyboard alike: adds it and returns true, or
 * closes the outline and returns false when it lies within the caller's distance of the first or
 * last corner. The candidate moves to the corner added, or to the corner that closed the outline.
 * Adding a corner clears the selection, so Backspace removes corners and never the roof the tool
 * just placed and selected.
 */
function useSetOutlineCorner(
  corners: RectangleCorners,
  placeBuiltRoof: PlaceBuiltRoof,
): (corner: RectangleCorner, floorId: string, closeDistanceMm: number) => boolean {
  const selection = useSelection()
  return (corner, targetFloorId, closeDistanceMm) => {
    const closing = closingCorner(corners.all(), corner.point, closeDistanceMm)
    corners.setCandidateCorner(closing ?? corner)
    if (closing === undefined) {
      corners.add(corner)
      selection.clear()
      return true
    }
    const points = corners.all().map(({ point }) => point)
    placeBuiltRoof(outlineRoofRequest(points, closing.point), targetFloorId)
    return false
  }
}

/**
 * In Rectangle, two primary presses, or two Enters at the keyboard candidate, draw a hip roof on
 * their rectangle. In Corners, presses and Enters set the outline's corners, and one on the first or
 * last corner closes the outline into a hip roof.
 */
export function useRoofTool(): ToolPointerHandlers {
  const floorId = useActiveFloorId()
  const snapCorner = useCornerSnap(floorId)
  const { shape } = useRoofToolShape()
  const corners = useRectangleCorners(floorId, shape)
  const placeBuiltRoof = usePlaceBuiltRoof(corners)
  const placeRoof = rectanglePlacer(corners, placeBuiltRoof)
  const setOutlineCorner = useSetOutlineCorner(corners, placeBuiltRoof)
  const snapRadiusMm = useSnapRadiusMm()
  useShowRoofLinesOnArming()

  const noFloor = () => corners.show({ notice: NO_FLOOR_SENTENCE })
  const keys = { ...ROOF_KEYS, floorId, snap: snapCorner, noFloor }
  useRectangleToolKeys(corners, { ...keys, armed: shape === 'rectangle', place: placeRoof })
  useRoofOutlineKeys(corners, {
    ...keys,
    armed: shape === 'corners',
    setCorner: setOutlineCorner,
    pointerCloseDistanceMm: snapRadiusMm,
  })

  function pressCorner(corner: RectangleCorner): void {
    if (floorId === null) return noFloor()
    if (shape !== 'corners') pressRectangleCorner(corner, floorId)
    else pressOutlineCorner(corner, floorId)
  }

  function pressOutlineCorner(corner: RectangleCorner, targetFloorId: string): void {
    if (!setOutlineCorner(corner, targetFloorId, snapRadiusMm)) return
    const outline = [...corners.all().map(({ point }) => point), corner.point]
    corners.show({ announcement: cornerSetSentence(corner), outline })
  }

  function pressRectangleCorner(corner: RectangleCorner, targetFloorId: string): void {
    const rectangle = advanceCorners(corners, corner)
    if (rectangle === undefined) corners.show({ announcement: cornerSetSentence(corner) })
    else placeRoof(rectangle, targetFloorId)
  }

  return useCornerPointer(corners, {
    snap: snapCorner,
    press: pressCorner,
    outlineTo: (corner) => pointerOutline(shape, corners, corner),
  })
}
