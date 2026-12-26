import { pointsCoincide, roofRectangleCorners, type Point, type RoofRectangle } from '../../core'
import type { ToolPointerHandlers } from '../tools/tool-entry'
import {
  rectangleFromCorners,
  showPlacement,
  type PlacementResult,
  type OutlineCorner,
  type OutlineCorners,
} from './outline-corners'
import { useCornerToolKeys } from './use-corner-tool-keys'
import { useCornerToolPointer } from './use-corner-tool-pointer'
import { useCornerSnap } from './use-outline-corners'

export interface RectangleToolSentences {
  /** Asks for an active floor, for a press and for Enter without one. */
  readonly noFloor: string
  /** What a first corner says once it is set. */
  readonly cornerSet: (corner: OutlineCorner) => string
  /** What Escape says after it drops a first corner. Absent: Escape ends the tool, corner or not. */
  readonly cleared?: string
}

export interface RectangleToolOptions {
  /** Whether the keys answer: a tool with more than one shape arms one shape at a time. */
  readonly armed: boolean
  readonly floorId: string | null
  readonly sentences: RectangleToolSentences
  /**
   * Places the shape on the rectangle that the two corners span, on the floor. It gives undefined
   * when the tool ended with the placement and has said so itself.
   */
  readonly place: (rectangle: RoofRectangle, floorId: string) => PlacementResult | undefined
  /**
   * The outline that a second corner at the pointer would place, or undefined where nothing fits. It
   * is drawn while the corner moves. Absent, or undefined for the rectangle: the rectangle is drawn.
   */
  readonly outlineOf?: (rectangle: RoofRectangle, floorId: string) => readonly Point[] | undefined
  /** The direction of every rectangle. Absent: that of the wall face a corner snapped to. */
  readonly along?: Point | undefined
  /** More outlines that a corner snaps to, beside the wall faces. */
  readonly outlines?: readonly (readonly Point[])[]
}

/**
 * A tool that draws a rectangle by two corners, each set by a primary press or by Enter at the
 * candidate. A second corner on the first one sets nothing, says nothing, and leaves the candidate
 * where it is. A refused second corner shows why and keeps the first, and after a placement the next
 * corner starts a new rectangle.
 */
export function useRectangleTool(
  corners: OutlineCorners,
  { armed, floorId, sentences, place, outlineOf, along, outlines }: RectangleToolOptions,
): ToolPointerHandlers {
  const snap = useCornerSnap(floorId, outlines)

  function setCorner(corner: OutlineCorner): void {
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
    const rectangle = rectangleFromCorners(first, corner, along)
    const result = place(rectangle, floorId)
    if (result !== undefined) showPlacement(corners, result, roofRectangleCorners(rectangle))
  }

  function outlineTo(corner: OutlineCorner) {
    const first = corners.first()
    if (first === undefined || floorId === null) return undefined
    const rectangle = rectangleFromCorners(first, corner, along)
    return outlineOf?.(rectangle, floorId) ?? roofRectangleCorners(rectangle)
  }

  const actions = { armed, floorId, snap, setCorner, outlineTo, clearedSentence: sentences.cleared }
  useCornerToolKeys(corners, actions)
  return useCornerToolPointer(corners, actions)
}
