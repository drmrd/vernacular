import {
  LENGTH_TOLERANCE_MM,
  distanceToSegment,
  dot,
  planToWorld,
  pointsCoincide,
  snappedPointBetween,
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
  /** The height of the top at each end; at a step, that of one of the two parts that meet there. */
  heightAtFrom: number
  heightAtTo: number
  positions: number[]
}

/**
 * What a cut top gives the solid under it: the faces of the top, the faces of the base under them,
 * and the upright faces between the two.
 */
export interface CutSolid {
  /** The flat convex parts of the top, and the triangles that draw them. */
  parts: FaceCorner[][]
  top: number[]
  base: number[]
  sides: CutSolidSide[]
}

/** One edge of a part of the top. Its corners hold the shared plan points, so they compare by identity. */
interface TopEdge {
  from: FaceCorner
  to: FaceCorner
}

/** The parts of the top, each cut part lowered so a pick on the roof cannot hit it. */
function loweredParts(parts: RoofPoint[][], flatHeight: number): RoofPoint[][] {
  return parts.map((part) => {
    const isCut = part.some(({ height }) => height < flatHeight)
    const gap = isCut ? SLAB_SIDE_FACE_INSET_MM : 0
    return part.map((corner) => ({ ...corner, height: corner.height - gap }))
  })
}

/** What is left of a flat convex part above the base; nothing where no corner is above it. */
function aboveBase(part: RoofPoint[]): RoofPoint[] {
  if (!part.some(({ height }) => height > 0)) return []
  return part.flatMap((corner, index) => {
    const next = part[(index + 1) % part.length]!
    const kept = corner.height >= 0 ? [corner] : []
    if (corner.height * next.height >= 0) return kept
    const fraction = corner.height / (corner.height - next.height)
    return [...kept, { ...snappedPointBetween(corner, next, fraction), height: 0 }]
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

/** The values with each one left out that is the same as an earlier one that stays. */
export function distinct<Value>(
  values: readonly Value[],
  areSame: (first: Value, second: Value) => boolean,
): Value[] {
  const kept: Value[] = []
  for (const value of values) {
    if (!kept.some((earlier) => areSame(earlier, value))) kept.push(value)
  }
  return kept
}

/** The parts with a corner at each shared point on their edges, so that all edges pair up. */
function partsWithSharedCorners(parts: RoofPoint[][], sharedPoints: Point[]): FaceCorner[][] {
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

/** The parts with one height wherever their heights at a shared plan point are the same. */
function withSettledHeights(parts: FaceCorner[][], heights: Map<Point, number[]>): FaceCorner[][] {
  return parts.map((part) =>
    part.map(({ plan, height }) => ({
      plan,
      height: heights.get(plan)!.find((shared) => sameHeight(shared, height))!,
    })),
  )
}

function edgesOf(parts: FaceCorner[][]): TopEdge[] {
  return parts.flatMap((part) =>
    part.map((from, index) => ({ from, to: part[(index + 1) % part.length]! })),
  )
}

/** The edge of the part on the other side of the edge, which runs the other way. */
function edgeBeyond({ from, to }: TopEdge, edges: TopEdge[]): TopEdge | undefined {
  return edges.find((other) => other.from.plan === to.plan && other.to.plan === from.plan)
}

/** The plan points inside an edge where the parts on its two sides change which one is higher. */
function crossingsOf(edges: TopEdge[]): Point[] {
  return edges.flatMap((edge) => {
    const beyond = edgeBeyond(edge, edges)
    if (beyond === undefined) return []
    const gapAtFrom = edge.from.height - beyond.to.height
    const gapAtTo = edge.to.height - beyond.from.height
    if (gapAtFrom * gapAtTo >= 0) return []
    const fraction = gapAtFrom / (gapAtFrom - gapAtTo)
    return [snappedPointBetween(edge.from.plan, edge.to.plan, fraction)]
  })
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
  const edges = edgesOf(parts)
  return edges.flatMap((edge, index) => {
    const { from, to } = edge
    const beyond = edgeBeyond(edge, edges)
    if (beyond !== undefined && edges.indexOf(beyond) < index) return []
    const footAtFrom = beyond?.to.height ?? 0
    const footAtTo = beyond?.from.height ?? 0
    const positions = trianglesAroundMiddle([
      ...cornersBetween({ plan: to.plan, height: footAtTo }, to.height, heights.get(to.plan)!),
      ...cornersBetween(from, footAtFrom, heights.get(from.plan)!),
    ])
    const ends = { from: from.plan, to: to.plan }
    return [{ ...ends, heightAtFrom: from.height, heightAtTo: to.height, positions }]
  })
}

/** The faces of the base, which look down, under the parts of the top. */
function baseUnder(parts: FaceCorner[][]): number[] {
  return parts.flatMap((part) =>
    trianglesAroundMiddle(part.map(({ plan }) => ({ plan, height: 0 })).reverse()),
  )
}

/** The parts of the top as they are drawn, with the heights that they have at each shared point. */
interface SettledTop {
  rings: FaceCorner[][]
  heights: Map<Point, number[]>
}

function settledTop(parts: RoofPoint[][], sharedPoints: Point[]): SettledTop {
  const rings = partsWithSharedCorners(parts, sharedPoints)
  const heights = heightsByPoint(rings.flat())
  return { rings: withSettledHeights(rings, heights), heights }
}

/**
 * The solid that stands on the ground, from the base at zero up to the flat height or to the cut
 * where that is lower (ADR-0297). Nothing stands where the cut is at the base or below it. Its faces
 * share their corners. Undefined where the cut leaves the whole top flat.
 */
export function cutSolidOver(
  ground: Point[],
  flatHeight: number,
  topCut: WallCover,
): CutSolid | undefined {
  const top = wallTopOver(ground, flatHeight, topCut)
  if (top.flat().every(({ height }) => height === flatHeight)) return undefined
  const parts = loweredParts(top, flatHeight).map(aboveBase)
  const corners = distinct(
    parts.flat().map(({ x, y }) => ({ x, y })),
    pointsCoincide,
  )
  const crossings = crossingsOf(edgesOf(settledTop(parts, corners).rings))
  const { rings, heights } = settledTop(parts, distinct([...corners, ...crossings], pointsCoincide))
  return {
    parts: rings,
    top: rings.flatMap(trianglesAroundMiddle),
    base: baseUnder(rings),
    sides: sidesUnder(rings, heights),
  }
}
