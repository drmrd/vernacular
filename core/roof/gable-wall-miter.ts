import { halfPlaneLeftOf, type HalfPlane } from '../geometry/convex-clip'
import { lineIntersection } from '../geometry/segment'
import { pointsCoincide } from '../geometry/tolerance'
import { dot, leftNormal, shift, subtract, unit } from '../geometry/vector'
import type { Point } from '../model/types'
import type { GableEndWall } from './gable-end-walls'

/** Where a gable wall stands across its edge line. */
export interface GableWallStrip {
  thickness: number
  /** Millimeters from the edge line to the wall's center line, positive toward the roof's inside. */
  centerOffset: number
}

/** The elevation of a gable wall and the strip that it stands on. */
export interface StandingGableWall {
  wall: GableEndWall
  strip: GableWallStrip
}

/** The cut that ends a gable wall where its faces cross those of the next one. */
export interface GableWallMiter {
  /** The ground on the wall's own side of the cut. */
  ownSide: HalfPlane
  /** The distance along the edge, from its start, of the crossing that lies farther out. */
  reachMm: number
}

/** The start of an elevation along its edge, or its end. */
type WallSide = 'from' | 'to'

/** The distances of the two faces from the edge line, positive toward the roof's inside. */
export function facesOf({ thickness, centerOffset }: GableWallStrip): {
  outside: number
  inside: number
} {
  return { outside: centerOffset - thickness / 2, inside: centerOffset + thickness / 2 }
}

function direction({ from, to }: GableEndWall): Point {
  return unit(subtract(to, from))
}

function endOf(wall: GableEndWall, side: WallSide): Point | undefined {
  const piece = wall.pieces.at(side === 'from' ? 0 : -1)
  if (piece === undefined) return undefined
  return shift(wall.from, direction(wall), side === 'from' ? piece.fromMm : piece.toMm)
}

/** Whether two ends stand at one point of the edge lines. */
function endsMeet(one: Point | undefined, other: Point | undefined): boolean {
  if (one === undefined || other === undefined) return false
  return pointsCoincide(one, other)
}

/** Where the lines of the same face of two walls cross; null for parallel walls. */
function faceCrossing(
  first: StandingGableWall,
  second: StandingGableWall,
  face: 'outside' | 'inside',
): Point | null {
  const onFace = ({ wall, strip }: StandingGableWall): Point =>
    shift(wall.from, leftNormal(wall.from, wall.to), facesOf(strip)[face])
  return lineIntersection(
    onFace(first),
    direction(first.wall),
    onFace(second),
    direction(second.wall),
  )
}

/**
 * The miter at one end of a gable wall, where it meets the end of another one at a corner point.
 * Undefined for an end that stays square.
 */
export function gableWallMiter(
  standing: StandingGableWall,
  side: WallSide,
  walls: readonly StandingGableWall[],
): GableWallMiter | undefined {
  const { wall } = standing
  const end = endOf(wall, side)
  const otherSide = side === 'from' ? 'to' : 'from'
  const neighbor = walls.find((other) => endsMeet(end, endOf(other.wall, otherSide)))
  if (neighbor === undefined) return undefined
  const outside = faceCrossing(standing, neighbor, 'outside')
  const inside = faceCrossing(standing, neighbor, 'inside')
  if (outside === null || inside === null) return undefined
  const reaches = [outside, inside].map((point) => dot(subtract(point, wall.from), direction(wall)))
  return side === 'from'
    ? { ownSide: halfPlaneLeftOf(inside, outside), reachMm: Math.min(...reaches) }
    : { ownSide: halfPlaneLeftOf(outside, inside), reachMm: Math.max(...reaches) }
}
