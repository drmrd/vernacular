import {
  dot,
  isSameFace,
  leftNormal,
  requiredPlanBounds,
  shift,
  subtract,
  unit,
  type CeilingPoint,
  type Point,
  type WallFaceId,
} from '../../core'
import type { CeilingPlan, CeilingWall } from '../paint/ceiling-plan'
import { acrossAxis, movedTo, placeOf } from './face-anchors'
import { isSamePlace, type FaceSize } from './face-diagram-geometry'
import { seenAlong, storedAlong } from './face-side-words'

/** The ceiling of a room on its drawing, where the lower left of the room is the origin. */
export interface CeilingDrawing {
  ceiling: CeilingPlan
  size: FaceSize
  /** Moves polygons in plan to their places on the drawing. */
  onDrawing: (polygons: readonly (readonly Point[])[]) => Point[][]
}

export function ceilingDrawing({ outline, holes, walls }: CeilingPlan): CeilingDrawing {
  const { min, max } = requiredPlanBounds(outline)
  const place = (point: Point): Point => subtract(point, min)
  const onDrawing = (polygons: readonly (readonly Point[])[]): Point[][] =>
    polygons.map((polygon) => polygon.map(place))
  return {
    ceiling: {
      outline: outline.map(place),
      holes: onDrawing(holes),
      walls: walls.map((wall) => ({ ...wall, from: place(wall.from), to: place(wall.to) })),
    },
    size: { widthMm: max.x - min.x, heightMm: max.y - min.y },
    onDrawing,
  }
}

export function wallOf({ walls }: CeilingPlan, face: WallFaceId): CeilingWall | undefined {
  return walls.find((wall) => isSameFace(wall.face, face))
}

/** The directions that a person who faces the wall has on the right and in the back. */
export function directionsAt({ from, to }: CeilingWall): { right: Point; intoRoom: Point } {
  return { right: unit(subtract(from, to)), intoRoom: leftNormal(from, to) }
}

/** The place at a distance along a wall, from its left as a person sees it, and into the room. */
export function placeBeside(
  wall: CeilingWall,
  { leftMm, inMm }: { leftMm: number; inMm: number },
): Point {
  const { right, intoRoom } = directionsAt(wall)
  return shift(shift(wall.to, right, leftMm), intoRoom, inMm)
}

const alongWall = ({ lengthMm }: CeilingWall) => acrossAxis({ widthMm: lengthMm })

/** How far a point of a ceiling is along its wall, from the left as a person sees it. */
export function seenFromLeft(wall: CeilingWall, { along }: CeilingPoint): number {
  return placeOf(seenAlong(wall.face.side, along), alongWall(wall))
}

export function placeOnCeiling(wall: CeilingWall, point: CeilingPoint): Point {
  return placeBeside(wall, { leftMm: seenFromLeft(wall, point), inMm: point.inMm ?? 0 })
}

/** The point at another place along the same wall. It is measured from where it was before. */
export function movedAlong(wall: CeilingWall, point: CeilingPoint, leftMm: number): CeilingPoint {
  const { side } = wall.face
  const along = movedTo(leftMm, seenAlong(side, point.along), alongWall(wall))
  return { ...point, along: storedAlong(side, along) }
}

/** The point at another place on the ceiling, measured from the same wall. */
export function movedOnCeiling(wall: CeilingWall, point: CeilingPoint, place: Point): CeilingPoint {
  if (isSamePlace(place, placeOnCeiling(wall, point))) return point
  const { right, intoRoom } = directionsAt(wall)
  const fromLeftEnd = subtract(place, wall.to)
  const moved = movedAlong(wall, point, dot(fromLeftEnd, right))
  return { ...moved, inMm: dot(fromLeftEnd, intoRoom) }
}
