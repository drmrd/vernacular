import { convexParts } from '../geometry/convex-parts'
import { subtractConvexPolygons } from '../geometry/convex-subtract'
import { polygonArea } from '../geometry/polygon'
import { leftNormal, shift, subtract, unit } from '../geometry/vector'
import type { Point, Wall } from '../model/types'

/** A clear span of a wall, as distances in millimeters from its start. */
export interface ClearSpan {
  readonly wall: Wall
  readonly from: number
  readonly to: number
}

type Span = Pick<ClearSpan, 'from' | 'to'>

/** The rectangle of a wall between its two square ends, or between two distances along it. */
export function bodyOf(wall: Wall, span?: Span): Point[] {
  const axis = subtract(wall.end, wall.start)
  const { from, to } = span ?? { from: 0, to: Math.hypot(axis.x, axis.y) }
  const along = unit(axis)
  const normal = leftNormal(wall.start, wall.end)
  const half = wall.thickness / 2
  const near = shift(wall.start, along, from)
  const far = shift(wall.start, along, to)
  return [
    shift(near, normal, -half),
    shift(far, normal, -half),
    shift(far, normal, half),
    shift(near, normal, half),
  ]
}

function areaLeft(shapes: readonly Point[][], covers: readonly (readonly Point[])[]): number {
  const holes = covers.flatMap(convexParts)
  return shapes
    .flatMap((shape) => subtractConvexPolygons(shape, holes))
    .reduce((sum, piece) => sum + Math.abs(polygonArea(piece)), 0)
}

/** The area of the shape, convex or not, in square millimeters, that no ring covers. */
export const areaClearOf = (shape: readonly Point[], rings: readonly (readonly Point[])[]) =>
  areaLeft(convexParts(shape), rings)

/** The area, in square millimeters, of the bodies of `walls` less their `clear` spans that no ring covers. */
export function uncoveredArea(
  walls: readonly Wall[],
  rings: readonly (readonly Point[])[],
  clear: readonly ClearSpan[] = [],
): number {
  const openings = clear.map(({ wall, ...span }) => bodyOf(wall, span))
  const bodies = walls.flatMap((wall, index) =>
    subtractConvexPolygons(bodyOf(wall), [
      ...walls.slice(0, index).map((earlier) => bodyOf(earlier)),
      ...openings,
    ]),
  )
  return areaLeft(bodies, rings)
}

/** The area of the rings, in square millimeters, that lies outside the bodies of all `walls`. */
export function areaOutsideWalls(
  walls: readonly Wall[],
  rings: readonly (readonly Point[])[],
): number {
  return areaLeft(
    rings.flatMap(convexParts),
    walls.map((wall) => bodyOf(wall)),
  )
}

/** The area of a clear span, in square millimeters, that the rings cover. */
export function coveredAreaOf(
  { wall, ...span }: ClearSpan,
  rings: readonly (readonly Point[])[],
): number {
  const body = bodyOf(wall, span)
  return Math.abs(polygonArea(body)) - areaLeft([body], rings)
}
