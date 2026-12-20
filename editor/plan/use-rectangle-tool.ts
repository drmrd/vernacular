import { pointsCoincide, roofRectangleCorners, type RoofRectangle } from '../../core'
import type { ToolPointerHandlers } from '../tools/tool-entry'
import {
  rectangleFromCorners,
  showPlacement,
  type PlacementResult,
  type RectangleCorner,
  type RectangleCorners,
} from './rectangle-corners'
import { useCornerToolKeys } from './use-corner-tool-keys'
import { useCornerToolPointer } from './use-corner-tool-pointer'
import { useCornerSnap } from './use-rectangle-corners'

export interface RectangleToolSentences {
  /** Asks for an active floor, for a press and for Enter without one. */
  readonly noFloor: string
  /** What a first corner says once it is set. */
  readonly cornerSet: (corner: RectangleCorner) => string
  /** What Escape says after it drops a first corner. */
  readonly cleared: string
}

export interface RectangleToolOptions {
  /** Whether the keys answer: a tool with more than one shape arms one shape at a time. */
  readonly armed: boolean
  readonly floorId: string | null
  readonly sentences: RectangleToolSentences
  /** Places the shape on the rectangle that the two corners span, on the floor. */
  readonly place: (rectangle: RoofRectangle, floorId: string) => PlacementResult
}

/**
 * A tool that draws a rectangle by two corners, each set by a primary press or by Enter at the
 * candidate. A second corner on the first one sets nothing, says nothing, and leaves the candidate
 * where it is. A refused second corner shows why and keeps the first, and after a placement the next
 * corner starts a new rectangle.
 */
export function useRectangleTool(
  corners: RectangleCorners,
  { armed, floorId, sentences, place }: RectangleToolOptions,
): ToolPointerHandlers {
  const snap = useCornerSnap(floorId)

  function setCorner(corner: RectangleCorner): void {
    if (floorId === null) return corners.show({ notice: sentences.noFloor })
    const first = corners.first()
    if (first !== undefined && pointsCoincide(first.point, corner.point)) {
      return corners.moveOutline([])
    }
    corners.setCandidateCorner(corner)
    if (first === undefined) {
      corners.add(corner)
      corners.show({ announcement: sentences.cornerSet(corner) })
      return
    }
    const rectangle = rectangleFromCorners(first, corner)
    showPlacement(corners, place(rectangle, floorId), roofRectangleCorners(rectangle))
  }

  function outlineTo(corner: RectangleCorner) {
    const first = corners.first()
    return first && roofRectangleCorners(rectangleFromCorners(first, corner))
  }

  const actions = { armed, floorId, snap, setCorner, outlineTo, clearedSentence: sentences.cleared }
  useCornerToolKeys(corners, actions)
  return useCornerToolPointer(corners, actions)
}
