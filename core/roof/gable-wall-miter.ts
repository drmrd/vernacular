import { halfPlaneLeftOf, type HalfPlane } from '../geometry/convex-clip'
import { distance } from '../geometry/point'
import { lineIntersection } from '../geometry/segment'
import { pointsCoincide } from '../geometry/tolerance'
import { dot, leftNormal, negate, shift, subtract, unit } from '../geometry/vector'
import type { Point } from '../model/types'
import { MITER_LIMIT, turnsSlightly } from '../topology/wall-footprint'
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
  /** The ends of the center lines of the walls below; empty or absent where no wall stands there. */
  endsBelow?: readonly Point[] | undefined
}

/** The cut that ends a gable wall at a corner: on the miter with the next one, or square. */
export interface GableWallCut {
  /** The ground on the wall's own side of the cut. */
  ownSide: HalfPlane
  /** The distance along the edge, from its start, of the point of the cut that lies farthest out. */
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
 * Whether both crossings lie within the miter limit of plan walls from the point where the center
 * lines cross. That point is midway between them, so their distance is held to twice the limit. As
 * for plan walls, the thicker wall sets the limit, and at a slight bend the thinner one.
 */
function isWithinMiterLimit(
  miter: { outside: Point; inside: Point },
  one: StandingGableWall,
  other: StandingGableWall,
): boolean {
  const thicknesses = [one.strip.thickness, other.strip.thickness]
  const thickness = turnsSlightly(direction(one.wall), direction(other.wall))
    ? Math.min(...thicknesses)
    : Math.max(...thicknesses)
  return distance(miter.outside, miter.inside) <= MITER_LIMIT * thickness
}

/** The point where the walls below two gable walls join; undefined where they do not. */
function joinBelow(one: StandingGableWall, other: StandingGableWall): Point | undefined {
  return one.endsBelow?.find((end) =>
    other.endsBelow?.some((otherEnd) => pointsCoincide(end, otherEnd)),
  )
}

/** The cut straight across a gable wall at a point of its center line. */
function squareCutAt(point: Point, { wall }: StandingGableWall, side: WallSide): GableWallCut {
  const along = direction(wall)
  const normal = side === 'from' ? along : negate(along)
  return {
    ownSide: { normal, offset: dot(point, normal) },
    reachMm: dot(subtract(point, wall.from), along),
  }
}

/**
 * The cut at one end of a gable wall, where it meets the end of another one at a corner point.
 * Past the miter limit the cut is square, at the point where the walls below join and end square
 * too. Undefined for an end that stays at the corner of the outline.
 */
export function gableWallMiter(
  standing: StandingGableWall,
  side: WallSide,
  walls: readonly StandingGableWall[],
): GableWallCut | undefined {
  const { wall } = standing
  const end = endOf(wall, side)
  const otherSide = side === 'from' ? 'to' : 'from'
  const neighbor = walls.find((other) => endsMeet(end, endOf(other.wall, otherSide)))
  if (neighbor === undefined) return undefined
  const outside = faceCrossing(standing, neighbor, 'outside')
  const inside = faceCrossing(standing, neighbor, 'inside')
  if (outside === null || inside === null) return undefined
  if (!isWithinMiterLimit({ outside, inside }, standing, neighbor)) {
    const join = joinBelow(standing, neighbor)
    return join === undefined ? undefined : squareCutAt(join, standing, side)
  }
  const reaches = [outside, inside].map((point) => dot(subtract(point, wall.from), direction(wall)))
  return side === 'from'
    ? { ownSide: halfPlaneLeftOf(inside, outside), reachMm: Math.min(...reaches) }
    : { ownSide: halfPlaneLeftOf(outside, inside), reachMm: Math.max(...reaches) }
}
