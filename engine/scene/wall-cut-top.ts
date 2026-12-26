import {
  LENGTH_TOLERANCE_MM,
  distanceToSegment,
  dot,
  planToWorld,
  pointsCoincide,
  subtract,
  wallTopOver,
  type Point,
  type RoofPoint,
  type WallCover,
} from '../../core'

import { SLAB_SIDE_FACE_INSET_MM, type FaceCorner } from './geometry-utils'

const FEWEST_FACE_CORNERS = 3

/** The upright faces of a solid over one piece of its ground's outline, or at a step in its top. */
export interface CutSolidSide {
  from: Point
  to: Point
  positions: number[]
}

/** What a cut top gives the solid under it: the faces of the top, and the upright faces below it. */
export interface CutSolid {
  top: number[]
  sides: CutSolidSide[]
}

/** One edge of a part of the top. Its corners hold the shared plan points, so they compare by identity. */
interface TopEdge {
  from: FaceCorner
  to: FaceCorner
}

/** The parts of the top over the ground, each cut part lowered so a pick on the roof cannot hit it. */
function loweredParts(ground: Point[], flatHeight: number, topCut: WallCover): RoofPoint[][] {
  return wallTopOver(ground, flatHeight, topCut).map((part) => {
    const isCut = part.some(({ height }) => height < flatHeight)
    const gap = isCut ? SLAB_SIDE_FACE_INSET_MM : 0
    return part.map((corner) => ({ ...corner, height: corner.height - gap }))
  })
}

/** The shared plan points on the edge that starts at `from`, without the one at its end. */
function cornersAlong(from: RoofPoint, to: RoofPoint, sharedPoints: Point[]): FaceCorner[] {
  const along = subtract(to, from)
  return sharedPoints
    .filter((point) => distanceToSegment(point, from, to) <= LENGTH_TOLERANCE_MM)
    .map((plan) => ({ plan, fraction: dot(subtract(plan, from), along) / dot(along, along) }))
    .sort((first, second) => first.fraction - second.fraction)
    .map(({ plan, fraction }) => ({
      plan,
      height: from.height + (to.height - from.height) * fraction,
    }))
    .slice(0, -1)
}

/** The values with each one left out that an earlier value is the same as. */
function distinct<Value>(
  values: readonly Value[],
  areSame: (first: Value, second: Value) => boolean,
): Value[] {
  return values.filter(
    (value, index) => values.findIndex((earlier) => areSame(earlier, value)) === index,
  )
}

/** The parts with a corner wherever another part has one on their edge, so that all edges pair up. */
function partsWithSharedCorners(parts: RoofPoint[][]): FaceCorner[][] {
  const plainPoints = parts.flat().map(({ x, y }) => ({ x, y }))
  const sharedPoints = distinct(plainPoints, pointsCoincide)
  return parts
    .map((part) =>
      part.flatMap((corner, index) =>
        cornersAlong(corner, part[(index + 1) % part.length]!, sharedPoints),
      ),
    )
    .filter((ring) => ring.length >= FEWEST_FACE_CORNERS)
}

function sameHeight(first: number, second: number): boolean {
  return Math.abs(first - second) <= LENGTH_TOLERANCE_MM
}

/** The heights that the top has at each shared plan point. */
function heightsByPoint(corners: FaceCorner[]): Map<Point, number[]> {
  return new Map(
    corners.map(({ plan }) => [
      plan,
      distinct(
        corners.filter((corner) => corner.plan === plan).map(({ height }) => height),
        sameHeight,
      ),
    ]),
  )
}

/** The corners up or down the line at one plan point, one at each height that the top has there. */
function cornersBetween(start: FaceCorner, endHeight: number, heights: number[]): FaceCorner[] {
  const between = heights
    .filter((height) => (height - start.height) * (height - endHeight) < 0)
    .sort((first, second) => (first - second) * Math.sign(endHeight - start.height))
  return [...new Set([start.height, ...between, endHeight])].map((height) => ({
    plan: start.plan,
    height,
  }))
}

/**
 * A flat convex face as triangles around its middle, so that a corner on a straight side makes no
 * triangle without area. Nothing for fewer than three corners.
 */
function trianglesAroundMiddle(corners: FaceCorner[]): number[] {
  if (corners.length < FEWEST_FACE_CORNERS) return []
  const world = corners.map(({ plan, height }) => planToWorld(plan, height))
  const mean = (values: number[]): number =>
    values.reduce((sum, value) => sum + value, 0) / values.length
  const middle = {
    x: mean(world.map(({ x }) => x)),
    y: mean(world.map(({ y }) => y)),
    z: mean(world.map(({ z }) => z)),
  }
  return world.flatMap((corner, index) =>
    [middle, corner, world[(index + 1) % world.length]!].flatMap(({ x, y, z }) => [x, y, z]),
  )
}

/**
 * The upright faces under the edges of the parts: down to the base along the outline, and down to
 * the part beyond it at a step. Two parts that meet get one face between them.
 */
function sidesUnder(parts: FaceCorner[][], heights: Map<Point, number[]>): CutSolidSide[] {
  const edges: TopEdge[] = parts.flatMap((part) =>
    part.map((from, index) => ({ from, to: part[(index + 1) % part.length]! })),
  )
  return edges.flatMap(({ from, to }, index) => {
    const beyond = edges.findIndex(
      (other) => other.from.plan === to.plan && other.to.plan === from.plan,
    )
    if (beyond >= 0 && beyond < index) return []
    const footAtFrom = edges[beyond]?.to.height ?? 0
    const footAtTo = edges[beyond]?.from.height ?? 0
    const positions = trianglesAroundMiddle([
      ...cornersBetween({ plan: to.plan, height: footAtTo }, to.height, heights.get(to.plan)!),
      ...cornersBetween(from, footAtFrom, heights.get(from.plan)!),
    ])
    return [{ from: from.plan, to: to.plan, positions }]
  })
}

/**
 * The top and the sides of the solid that stands on the ground, from the base at zero up to the flat
 * height or to the cut where that is lower (ADR-0297). Its faces share their corners. Undefined where
 * the cut leaves the whole top flat.
 */
export function cutSolidOver(
  ground: Point[],
  flatHeight: number,
  topCut: WallCover,
): CutSolid | undefined {
  const parts = loweredParts(ground, flatHeight, topCut)
  if (parts.flat().every(({ height }) => height === flatHeight)) return undefined
  const rings = partsWithSharedCorners(parts)
  const heights = heightsByPoint(rings.flat())
  const settled = rings.map((ring) =>
    ring.map(({ plan, height }) => ({
      plan,
      height: heights.get(plan)!.find((shared) => sameHeight(shared, height))!,
    })),
  )
  return { top: settled.flatMap(trianglesAroundMiddle), sides: sidesUnder(settled, heights) }
}
