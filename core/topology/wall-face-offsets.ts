import { ringEdges } from '../geometry/ring-edges'
import { lineIntersection } from '../geometry/segment'
import { ANGLE_TOLERANCE_RAD, LENGTH_TOLERANCE_MM, pointsCoincide } from '../geometry/tolerance'
import { dot, leftPerp, negate, shift, subtract, unit } from '../geometry/vector'
import type { Point } from '../model/types'

import { standingFan } from './buried-wall-ends'
import { junctionFans } from './junction-fans'
import { type JunctionFill, junctionFills } from './junction-fill'
import { junctionOf } from './junction-openings'
import type { Spoke } from './junction-wedges'
import type { PlanarGraph } from './wall-graph'
import {
  assignCorner,
  buildSpokes,
  type FanContext,
  isPointFootprint,
  longestMiter,
  squareFootprint,
  wallFootprints,
  type WallFootprint,
} from './wall-footprint'

/** A wall over less of the ground beside a face than this only touches the face. */
const LEAST_COVER_MM = 5

/** The lookups of a fan whose lines run `distanceMm` out from the faces of its walls. */
interface OffsetContext extends FanContext {
  /** The corners of the lines, which this module writes. */
  result: WallFootprint[]
  /** The footprints of the walls themselves. */
  footprints: readonly WallFootprint[]
  /** The rings that the plan paints between the walls of the junction at hand. */
  cores: readonly Point[][]
  distanceMm: number
}

/** A wall and its counterclockwise neighbor at a junction, with the `fan` of all walls there. */
interface NeighborPair {
  vertex: Point
  fan: readonly Spoke[]
  spoke: Spoke
  neighbor: Spoke
}

/** The lines on one side of a wall, as they leave a junction. */
interface WallSide {
  vertex: Point
  own: Spoke
  sideDir: Point
}

/** One side of a wall in a wedge, with the walls that its lines can meet, the one across first. */
interface WedgeSide extends WallSide {
  others: readonly Spoke[]
}

/** Everything on the side of a line that `outward` does not point to. */
interface HalfPlane {
  point: Point
  outward: Point
}

/** A stretch of a line, in millimeters along its wall from the junction. */
interface Stretch {
  from: number
  to: number
}

/**
 * The corners of the two lines that run `distanceMm` out from the faces of every edge, in edge order.
 * At 0 they are the faces. `wallFootprints` decides how a face ends and which walls cover it, so both
 * lines of a face end the same way, past every wall and junction core that covers the face. The lines
 * of a buried edge have no length.
 */
export function wallFaceOffsets(
  graph: PlanarGraph,
  thicknessByEdge: number[],
  distanceMm: number,
): WallFootprint[] {
  const fans = junctionFans(graph)
  const footprints = wallFootprints(graph, thicknessByEdge, { fans })
  const isBuried = (edgeIndex: number): boolean =>
    isPointFootprint(footprints[edgeIndex] as WallFootprint)
  const result = graph.edges.map((edge, index) =>
    isBuried(index)
      ? (footprints[index] as WallFootprint)
      : squareFootprint(graph, edge, (thicknessByEdge[index] as number) + 2 * distanceMm),
  )
  const halves = thicknessByEdge.map((thickness) => thickness / 2)
  const reaches = thicknessByEdge.map((thickness) => longestMiter(thickness))
  const coresAt = coresByJunction(graph, junctionFills(graph, thicknessByEdge, { fans }))
  const shared = { graph, fans, halves, reaches, result, footprints, distanceMm }
  for (const junction of fans.keys()) {
    const context: OffsetContext = { ...shared, cores: coresAt.get(junction) ?? [] }
    const members = standingFan(context, junction, isBuried)
    if (members.length < 2) continue
    const vertex = graph.vertices[junction] as Point
    const fan = buildSpokes(context, junction, members)
    fan.forEach((spoke, index) => {
      const neighbor = fan[(index + 1) % fan.length] as Spoke
      startLinesBetween(context, { vertex, fan, spoke, neighbor })
    })
  }
  return result
}

/** The rings of the fills at each junction that has any. */
function coresByJunction(
  graph: PlanarGraph,
  fills: readonly JunctionFill[],
): ReadonlyMap<number, readonly Point[][]> {
  const cores = new Map<number, Point[][]>()
  for (const fill of fills) {
    const junction = junctionOf(graph, fill)
    cores.set(junction, [...(cores.get(junction) ?? []), fill.polygon])
  }
  return cores
}

/** Starts the line of each of two neighbors on the side that faces the other. */
function startLinesBetween(
  context: OffsetContext,
  { vertex, fan, spoke, neighbor }: NeighborPair,
): void {
  const startLine = (own: Spoke, facing: Spoke, sideDir: Point): void => {
    const rest = fan.filter((wall) => wall !== own && wall !== facing)
    const side: WedgeSide = { vertex, own, sideDir, others: [facing, ...rest] }
    const point = shift(squareStart(side, context.distanceMm), own.out, startAlong(context, side))
    assignCorner(context.result, own, { sideDir, point })
  }
  startLine(spoke, neighbor, leftPerp(spoke.out))
  startLine(neighbor, spoke, negate(leftPerp(neighbor.out)))
}

/**
 * How far along its wall a line starts: at the end of its face, or past the walls and the junction
 * cores that cover it.
 * A wall that reaches less than `LEAST_COVER_MM` over a face covers nothing of it: it touches the face
 * with its end or its corner.
 */
function startAlong({ footprints, cores, distanceMm }: OffsetContext, side: WedgeSide): number {
  const { own, others, vertex } = side
  const corner = faceCorner(footprints, side)
  const faceStart = dot(subtract(corner, vertex), own.out)
  const inFront = { ...side, own: { ...own, half: own.half + LEAST_COVER_MM } }
  const wallExits = others.flatMap((wall) => {
    const covered = stretchInside(inFront, wall, { footprints, distanceMm: 0 })
    const isCovered = covered.to > Math.max(covered.from, faceStart) + LENGTH_TOLERANCE_MM
    return isCovered ? stretchInside(side, wall, { footprints, distanceMm }).to : []
  })
  const coreExits = cores.flatMap((core) => {
    const isCovered = exitFrom(core, inFront, 0) > faceStart + LENGTH_TOLERANCE_MM
    return isCovered ? exitFrom(core, side, distanceMm) : []
  })
  return Math.max(lineStart(side, corner, distanceMm), ...wallExits, ...coreExits)
}

/** How far along its wall a line last comes out of a ring; `-Infinity` where it misses the ring. */
function exitFrom(ring: readonly Point[], side: WallSide, distanceMm: number): number {
  const { own, sideDir } = side
  const start = squareStart(side, distanceMm)
  const crossings = ringEdges(ring).flatMap(({ from, to }) => {
    const [before, after] = [subtract(from, start), subtract(to, start)]
    const [beyond, beyondAfter] = [dot(before, sideDir), dot(after, sideDir)]
    if (beyond > 0 === beyondAfter > 0) return []
    const share = beyond / (beyond - beyondAfter)
    return dot(before, own.out) + share * dot(subtract(after, before), own.out)
  })
  return Math.max(...crossings)
}

/**
 * The corner where the bare face of a wall starts: its own corner, or the corner of the wall across
 * where that one lies further along the same face.
 */
function faceCorner(footprints: readonly WallFootprint[], side: WedgeSide): Point {
  const { vertex, own, sideDir, others } = side
  const isLeft = dot(sideDir, leftPerp(own.out)) > 0
  const corner = cornerOnSide(footprints, own, sideDir)
  const facing = others[0] as Spoke
  const facingLeft = leftPerp(facing.out)
  const across = cornerOnSide(footprints, facing, isLeft ? negate(facingLeft) : facingLeft)
  const isOnFace =
    Math.abs(dot(subtract(across, vertex), sideDir) - own.half) <= LENGTH_TOLERANCE_MM
  return isOnFace && dot(subtract(across, corner), own.out) > 0 ? across : corner
}

/** The corner of a wall at the junction on the side that `sideDir` points to. */
function cornerOnSide(footprints: readonly WallFootprint[], wall: Spoke, sideDir: Point): Point {
  return cornersAtJunction(footprints, wall)[dot(sideDir, wall.normal) > 0 ? 0 : 1]
}

/**
 * Where a line starts by the corner of its face alone. A square end stays square. A corner where the
 * face crosses the face of another wall moves out along both faces. Any other corner, on the free
 * end of a short wall, stays as far along.
 */
function lineStart(side: WedgeSide, corner: Point, distanceMm: number): number {
  const { vertex, own, others } = side
  if (pointsCoincide(corner, squareStart(side, 0))) return 0
  const alongOf = (point: Point): number => dot(subtract(point, vertex), own.out)
  for (const wall of others) {
    const other = sideThrough({ vertex, own: wall }, corner)
    if (other === null) continue
    const atFaces = crossingBeside(side, other, 0)
    if (atFaces === null || !pointsCoincide(atFaces, corner)) continue
    return alongOf(crossingBeside(side, other, distanceMm) as Point)
  }
  return alongOf(corner)
}

/** Where the lines `distanceMm` out from two faces cross, or null where the faces are parallel. */
function crossingBeside(side: WallSide, other: WallSide, distanceMm: number): Point | null {
  const [start, otherStart] = [squareStart(side, distanceMm), squareStart(other, distanceMm)]
  return lineIntersection(start, side.own.out, otherStart, other.own.out)
}

/** The side of a wall whose face runs through `point`, or null. */
function sideThrough({ vertex, own }: Omit<WallSide, 'sideDir'>, point: Point): WallSide | null {
  const left = leftPerp(own.out)
  const across = dot(subtract(point, vertex), left)
  if (Math.abs(Math.abs(across) - own.half) > LENGTH_TOLERANCE_MM) return null
  return { vertex, own, sideDir: across > 0 ? left : negate(left) }
}

/**
 * The stretch of a line that lies between the lines at the same distance beside another wall, and
 * between the two ends of that wall. It runs backward where the line misses that ground.
 */
function stretchInside(
  side: WallSide,
  wall: Spoke,
  { footprints, distanceMm }: Pick<OffsetContext, 'footprints' | 'distanceMm'>,
): Stretch {
  const { vertex, own } = side
  const start = squareStart(side, distanceMm)
  const stretch: Stretch = { from: -Infinity, to: Infinity }
  for (const { point, outward } of boundsOf(vertex, wall, { footprints, distanceMm })) {
    const beyond = dot(subtract(start, point), outward)
    const climb = dot(own.out, outward)
    if (climb > ANGLE_TOLERANCE_RAD) stretch.to = Math.min(stretch.to, -beyond / climb)
    else if (climb < -ANGLE_TOLERANCE_RAD) stretch.from = Math.max(stretch.from, -beyond / climb)
    else if (beyond > -LENGTH_TOLERANCE_MM) return { from: 0, to: 0 }
  }
  return stretch
}

/** The two sides of a wall `distanceMm` out from its faces, its end at the junction, and its far end. */
function boundsOf(
  vertex: Point,
  wall: Spoke,
  { footprints, distanceMm }: Pick<OffsetContext, 'footprints' | 'distanceMm'>,
): HalfPlane[] {
  const left = leftPerp(wall.out)
  const [plus, minus] = cornersAtJunction(footprints, wall)
  const acrossEnd = leftPerp(unit(subtract(plus, minus)))
  return [
    ...[left, negate(left)].map((outward) => ({
      point: shift(vertex, outward, wall.half + distanceMm),
      outward,
    })),
    { point: plus, outward: dot(acrossEnd, wall.out) < 0 ? acrossEnd : negate(acrossEnd) },
    { point: wall.far, outward: wall.out },
  ]
}

/** The two corners of a wall at the junction, the one on its `+normal` side first. */
function cornersAtJunction(footprints: readonly WallFootprint[], wall: Spoke): [Point, Point] {
  const { aPlus, aMinus, bPlus, bMinus } = footprints[wall.edgeIndex] as WallFootprint
  return wall.atA ? [aPlus, aMinus] : [bPlus, bMinus]
}

/** The start of a line with a square end. */
function squareStart({ vertex, own, sideDir }: WallSide, distanceMm: number): Point {
  return shift(vertex, sideDir, own.half + distanceMm)
}
