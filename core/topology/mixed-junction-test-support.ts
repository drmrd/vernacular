import { convexParts } from '../geometry/convex-parts'
import { subtractConvexPolygons } from '../geometry/convex-subtract'
import { distance } from '../geometry/point'
import { polygonArea } from '../geometry/polygon'
import type { Point, Wall } from '../model/types'
import { deriveDrawing, outlineOf, wallOf } from './partition-end-test-support'
import { isPointFootprint } from './wall-footprint'

/** A wall that leaves the origin: its thickness, its heading in degrees, and its length. */
export type Arm = readonly [thickness: number, degrees: number, length?: number]

const ARM_LENGTH_MM = 3000
const HALF_TURN_DEGREES = 180
/** The expected corners are written to one decimal place. */
const CORNER_TOLERANCE_MM = 0.1
const ORIGIN: Point = { x: 0, y: 0 }

export function towards(degrees: number, length = ARM_LENGTH_MM): Point {
  const angle = (degrees * Math.PI) / HALF_TURN_DEGREES
  return { x: length * Math.cos(angle), y: length * Math.sin(angle) }
}

/** The walls of the arms in their order, with the ids `arm-0`, `arm-1`, and so on. */
export const armWalls = (arms: readonly Arm[]): Wall[] =>
  arms.map(([thickness, degrees, length], index) =>
    wallOf(`arm-${index}`, [ORIGIN, towards(degrees, length)], thickness),
  )

/** The drawing of the arms; `rings` holds every footprint that is not a point, and every fill. */
export function drawArms(arms: readonly Arm[]) {
  const walls = armWalls(arms)
  const { graph, footprints, fills } = deriveDrawing(walls)
  const footprintOf = (arm: number) =>
    footprints[graph.edges.findIndex((edge) => edge.wallId === `arm-${arm}`)]!
  const rings = [
    ...footprints.filter((footprint) => !isPointFootprint(footprint)).map(outlineOf),
    ...fills.map((fill) => fill.polygon),
  ]
  return { walls, fills, rings, footprintOf }
}

/**
 * The corners of each arm at the origin, each as the corner of its counterclockwise face and
 * that of its clockwise face, seen from the origin along the wall.
 */
export function junctionCorners(arms: readonly Arm[]): Point[][] {
  const { footprintOf } = drawArms(arms)
  return arms.map((_, arm) => [footprintOf(arm).aPlus, footprintOf(arm).aMinus])
}

/**
 * `actual` with each point that lies within the tolerance of its expected point replaced by that
 * point, so that `toEqual` passes on near points and shows the far ones as they are.
 */
export const snapped = (actual: Point[][], expected: readonly (readonly Point[])[]): Point[][] =>
  actual.map((points, outer) =>
    points.map((point, inner) => {
      const wanted = expected[outer]?.[inner]
      return wanted !== undefined && distance(point, wanted) < CORNER_TOLERANCE_MM ? wanted : point
    }),
  )

/** By x and then y, so that the start and the direction of a ring do not count. */
export const inPositionOrder = (points: readonly Point[]): Point[] =>
  [...points].sort((p, q) => p.x - q.x || p.y - q.y)

/** The fills of the arms in position order, their points near an `expected` one snapped to it. */
export function fillPoints(arms: readonly Arm[], expected: readonly Point[]): Point[][] {
  return drawArms(arms).fills.map(({ polygon }) =>
    inPositionOrder(
      polygon.map(
        (point) =>
          expected.find((wanted) => distance(point, wanted) < CORNER_TOLERANCE_MM) ?? point,
      ),
    ),
  )
}

const areaOf = (pieces: readonly (readonly Point[])[]): number =>
  pieces.reduce((sum, piece) => sum + Math.abs(polygonArea(piece)), 0)

/** The area, in square millimeters, that each ring shares with each later one, summed. */
export function areaCoveredTwice(rings: readonly (readonly Point[])[]): number {
  return rings.reduce((total, ring, index) => {
    const parts = convexParts(ring)
    const shared = rings.slice(index + 1).map((later) => {
      const left = parts.flatMap((part) => subtractConvexPolygons(part, convexParts(later)))
      return areaOf(parts) - areaOf(left)
    })
    return total + shared.reduce((sum, area) => sum + area, 0)
  }, 0)
}
