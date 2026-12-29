import { distance } from '../geometry/point'
import { lineIntersection, pointOnSegment } from '../geometry/segment'
import { ANGLE_TOLERANCE_RAD, LENGTH_TOLERANCE_MM, pointsCoincide } from '../geometry/tolerance'
import { dot, leftNormal, leftPerp, negate, shift, subtract, unit } from '../geometry/vector'
import type { Point } from '../model/types'

import {
  buriedEdges,
  type FanGraph,
  type FanMember,
  farEnd,
  isFreeEnd,
  standingFan,
} from './buried-wall-ends'
import { type FanOptions, isSelfLoop, junctionFans } from './junction-fans'
import type { GraphEdge, PlanarGraph } from './wall-graph'

export { incidentEdgesWithoutLoops, vertexIncidence } from './junction-fans'

/**
 * The plan-space footprint of one wall edge: its four ground-plane corners, two at
 * each endpoint. `aPlus` and `bPlus` sit on the edge's `+normal` (interior) side,
 * `aMinus` and `bMinus` on its `-normal` (exterior) side, where the normal is the
 * left-hand normal of the edge direction `a -> b`. A square end's corners are the
 * endpoint offset by half the wall thickness to each side; a mitered end's corners
 * are where this edge's face lines cross its neighbor's in the junction fan. All four
 * corners of an edge that is buried in other walls sit at the junction where it is buried.
 */
export interface WallFootprint {
  /** `+normal` side corner at endpoint `a`. */
  aPlus: Point
  /** `-normal` side corner at endpoint `a`. */
  aMinus: Point
  /** `+normal` side corner at endpoint `b`. */
  bPlus: Point
  /** `-normal` side corner at endpoint `b`. */
  bMinus: Point
}

/**
 * One edge as seen from a junction vertex: its outgoing unit direction from the
 * vertex, its far end, its half-thickness, whether the edge meets the fan with its `a` end, the
 * edge's global `+normal`, and the edge's index into the footprint result. `endsFree` marks a
 * piece whose far end meets no other wall.
 */
export interface Spoke {
  edgeIndex: number
  atA: boolean
  out: Point
  far: Point
  half: number
  normal: Point
  endsFree: boolean
}

/**
 * The open ground between a spoke and its counter-clockwise neighbor at a vertex, with the
 * `fan` of all spokes there. `incidence` counts every piece that meets at the vertex, also one that
 * is buried there and so is not in the fan.
 */
interface Wedge {
  vertex: Point
  fan: readonly Spoke[]
  incidence: number
  spoke: Spoke
  neighbor: Spoke
}

/** Per-call lookups shared while resolving every junction fan into footprints. */
export interface FanContext extends FanGraph {
  halves: readonly number[]
  /** How far from a junction each edge can put a shared corner. */
  reaches: readonly number[]
  result: WallFootprint[]
}

/**
 * A miter that would reach past this multiple of the larger half-thickness of its two
 * walls comes from a corner too acute to cut cleanly, so both ends fall back to a square
 * cap rather than draw a long spike. At a slight bend the smaller half-thickness counts
 * (ADR-0320, rule 8). Within the limit, a thin wall ends on the near face of a thick one where a
 * shared corner would cut into the thick wall.
 */
export const MITER_LIMIT = 4

/**
 * How far from a junction the corner of a wall can lie, where no wall there is thicker than
 * `thickest`. The wall itself can be thinner, because the thick one sets the miter limit for both.
 */
export function longestMiter(thickest: number): number {
  return (MITER_LIMIT * thickest) / 2
}

/** From this many pieces on, one can stick out of the corner of the others. */
const MIN_PIECES_PAST_A_CORNER = 3

/** Only where this many pieces meet does a thin wall end on the near face of a thick one. */
const PIECES_AT_A_CORNER = 2

const EIGHTH_TURN_DIVISOR = 4

/** Two walls that turn by less than this meet at a slight bend. */
const SLIGHT_BEND_RAD = Math.PI / EIGHTH_TURN_DIVISOR

/**
 * The plan-space footprint of every edge in a floor's wall graph, in the graph's
 * edge order. `thicknessByEdge[i]` is the thickness of the wall on edge `i`. Each
 * junction vertex is resolved as a fan of its incident edges, sharing one miter
 * point per wedge between angular neighbors so the walls tile the joint at any
 * incidence; a free end, a collinear continuation, and an over-limit acute wedge
 * fall back to each wall's own square face-offset point. At a sharp corner of two walls the
 * thicker one ends square and the thinner one on its near face (`thinWallOnNearFace`). An end
 * that is buried in the other walls at a junction draws nothing and cuts nothing (ADR-0320,
 * rule 9). With `options.fans`, each junction's order comes from the map; without it the fans
 * are computed here.
 */
export function wallFootprints(
  graph: PlanarGraph,
  thicknessByEdge: number[],
  options?: FanOptions,
): WallFootprint[] {
  const result = graph.edges.map((edge, index) =>
    squareFootprint(graph, edge, thicknessByEdge[index] ?? 0),
  )
  const halves = graph.edges.map((_, index) => (thicknessByEdge[index] ?? 0) / 2)
  const reaches = halves.map((half) => half * MITER_LIMIT)
  const fans = options?.fans ?? junctionFans(graph)
  const context: FanContext = { graph, fans, halves, reaches, result }
  const buriedAt = buriedEdges({
    ...context,
    bodiesAt: (junction, edgeIndexes) => bodiesAt(context, junction, edgeIndexes),
  })
  for (const junction of context.fans.keys()) {
    const isBuried = (edgeIndex: number): boolean => buriedAt.has(edgeIndex)
    resolveVertex(context, junction, standingFan(context, junction, isBuried))
  }
  for (const [edgeIndex, junction] of buriedAt) {
    result[edgeIndex] = pointFootprint(graph.vertices[junction] as Point)
  }
  return result
}

/** True when the four corners are one point: the edge is buried or runs from a junction to itself. */
export function isPointFootprint({ aPlus, aMinus, bPlus, bMinus }: WallFootprint): boolean {
  return [aMinus, bPlus, bMinus].every((corner) => pointsCoincide(aPlus, corner))
}

function pointFootprint(point: Point): WallFootprint {
  return { aPlus: point, aMinus: point, bPlus: point, bMinus: point }
}

/**
 * The square footprint: each endpoint offset by half the width to both sides. An edge
 * from a junction to itself has no direction, so its four corners sit at the junction.
 */
export function squareFootprint(graph: PlanarGraph, edge: GraphEdge, width: number): WallFootprint {
  const a = graph.vertices[edge.a] as Point
  const b = graph.vertices[edge.b] as Point
  if (isSelfLoop(edge)) return pointFootprint(a)
  const normal = leftNormal(a, b)
  const half = width / 2
  return {
    aPlus: shift(a, normal, half),
    aMinus: shift(a, normal, -half),
    bPlus: shift(b, normal, half),
    bMinus: shift(b, normal, -half),
  }
}

/**
 * Resolve one vertex's fan, writing each incident edge's corners at the vertex into
 * `context.result`. A vertex with fewer than two standing edges keeps its square default.
 */
function resolveVertex(
  context: FanContext,
  vertexIndex: number,
  members: readonly FanMember[],
): void {
  if (members.length < 2) return
  for (const wedge of wedgesAt(context, vertexIndex, members)) {
    const { spokeCorner, neighborCorner } = wedgeCorners(wedge)
    const { spoke, neighbor } = wedge
    assignCorner(context.result, spoke, { sideDir: leftPerp(spoke.out), point: spokeCorner })
    assignCorner(context.result, neighbor, {
      sideDir: negate(leftPerp(neighbor.out)),
      point: neighborCorner,
    })
  }
}

/**
 * The rings that the pieces at a junction cover: the core between their near corners, and each
 * piece from its near corners to a square far end.
 */
function bodiesAt(
  context: FanContext,
  vertexIndex: number,
  edgeIndexes: readonly number[],
): Point[][] {
  const members = edgeIndexes.map((edgeIndex) => ({ edgeIndex, end: vertexIndex }))
  const wedges = wedgesAt(context, vertexIndex, members).map((wedge) => ({
    ...wedge,
    ...wedgeCorners(wedge),
  }))
  const pieces = wedges.map(({ spoke, spokeCorner }, index) => {
    const { neighborCorner } = wedges.at(index - 1) as (typeof wedges)[number]
    const side = leftPerp(spoke.out)
    const farCorners = [-spoke.half, spoke.half].map((offset) => shift(spoke.far, side, offset))
    return [spokeCorner, neighborCorner, ...farCorners]
  })
  return [
    wedges.flatMap(({ spokeCorner, neighborCorner }) => [spokeCorner, neighborCorner]),
    ...pieces,
  ]
}

/** The fan arrives counterclockwise, so each spoke pairs with its neighbor. */
function wedgesAt(
  context: FanContext,
  vertexIndex: number,
  members: readonly FanMember[],
): Wedge[] {
  const vertex = context.graph.vertices[vertexIndex] as Point
  const fan = buildSpokes(context, vertexIndex, members)
  const incidence = context.fans.get(vertexIndex)?.length ?? fan.length
  return fan.map((spoke, index) => {
    const neighbor = fan[(index + 1) % fan.length] as Spoke
    return { vertex, fan, incidence, spoke, neighbor }
  })
}

/** The spokes of a vertex: one per incident edge, leaving the vertex outward. */
export function buildSpokes(
  context: FanContext,
  vertexIndex: number,
  members: readonly FanMember[],
): Spoke[] {
  const vertex = context.graph.vertices[vertexIndex] as Point
  return members.map((member) => {
    const { edgeIndex, end } = member
    const edge = context.graph.edges[edgeIndex] as GraphEdge
    const farVertex = farEnd(context, member)
    const far = context.graph.vertices[farVertex] as Point
    // `a` and `b` are the edge's canonical endpoints, fixing the global `leftNormal(a, b)`
    // direction; `vertex`/`far` are the same two points ordered from this junction outward.
    const a = context.graph.vertices[edge.a] as Point
    const b = context.graph.vertices[edge.b] as Point
    return {
      edgeIndex,
      atA: edge.a === end,
      out: unit(subtract(far, vertex)),
      far,
      half: context.halves[edgeIndex] as number,
      normal: leftNormal(a, b),
      endsFree: isFreeEnd(context, farVertex),
    }
  })
}

/** The corner of each of a wedge's two walls on the side of the wedge. */
interface WedgeCorners {
  spokeCorner: Point
  neighborCorner: Point
}

/**
 * Resolve a wedge: the shared miter point of its two bordering face lines, or each
 * wall's own corner when the faces are parallel (collinear) or the miter runs past the
 * limit. The miter is the crossing of the counter-clockwise spoke's `+leftPerp` face and the
 * clockwise neighbor's `-leftPerp` face. A thick wall that `staysSquare` keeps its own corner
 * beside a miter, and so does one that a thin wall ends on (`thinWallOnNearFace`).
 */
function wedgeCorners(wedge: Wedge): WedgeCorners {
  const { vertex, spoke, neighbor } = wedge
  const spokeFace = shift(vertex, leftPerp(spoke.out), spoke.half)
  const neighborFace = shift(vertex, leftPerp(neighbor.out), -neighbor.half)
  const miter = lineIntersection(spokeFace, spoke.out, neighborFace, neighbor.out)
  const shared = sharedMiterPoint(wedge, miter)
  if (shared !== null) {
    const square = { spokeCorner: spokeFace, neighborCorner: neighborFace }
    return (
      thinWallOnNearFace(wedge, square, shared) ?? {
        spokeCorner: staysSquare(wedge, spoke, shared) ? spokeFace : shared,
        neighborCorner: staysSquare(wedge, neighbor, shared) ? neighborFace : shared,
      }
    )
  }
  return {
    spokeCorner: cornerOnThinnerWall(wedge, spoke) ?? spokeFace,
    neighborCorner: cornerOnThinnerWall(wedge, neighbor) ?? neighborFace,
  }
}

/**
 * Whether the square end of a wall reaches past the far face of a thinner wall that leaves its end
 * at the angle with `cosine`. A corner that the two share would then cut into the thicker wall
 * (ADR-0320, rule 8). Walls of one thickness never meet this way.
 */
export function endReachesPastThinnerWall(
  thickHalf: number,
  thinHalf: number,
  cosine: number,
): boolean {
  return thickHalf * cosine > thinHalf + LENGTH_TOLERANCE_MM
}

/**
 * The corners of a wedge at a sharp corner of two walls where a `shared` corner would cut into the
 * thicker one: that wall keeps its `square` corner, and the thinner wall ends where its face
 * crosses the near face of the thicker one, as a partition does at a T. Null where a third piece
 * meets the two, also a buried one, where the shared corner leaves the thicker wall whole, and
 * where a wall with a free end is too short to reach the shared corner.
 */
function thinWallOnNearFace(
  wedge: Wedge,
  square: WedgeCorners,
  shared: Point,
): WedgeCorners | null {
  const { spoke, neighbor } = wedge
  if (wedge.incidence !== PIECES_AT_A_CORNER || isPastShortEnd(wedge, shared)) return null
  const cosine = dot(spoke.out, neighbor.out)
  if (endReachesPastThinnerWall(neighbor.half, spoke.half, cosine)) {
    return { ...square, spokeCorner: onNearFace(wedge, square.spokeCorner, spoke) }
  }
  if (endReachesPastThinnerWall(spoke.half, neighbor.half, cosine)) {
    return { ...square, neighborCorner: onNearFace(wedge, square.neighborCorner, neighbor) }
  }
  return null
}

/**
 * Where the face of `thin` through `onFace` crosses the face of the other wall of the wedge that
 * lies toward `thin`. The two walls are not in line, so the faces cross.
 */
function onNearFace({ vertex, spoke, neighbor }: Wedge, onFace: Point, thin: Spoke): Point {
  const thick = thin === spoke ? neighbor : spoke
  const across = leftPerp(thick.out)
  const nearFace = shift(vertex, across, Math.sign(dot(across, thin.out)) * thick.half)
  return lineIntersection(onFace, thin.out, nearFace, thick.out) as Point
}

/**
 * Whether `wall` ends square although the wedge has a `shared` corner: it is at least as thick as
 * the other, a thinner wall goes on from it, and the other wall leaves back along its side. That
 * corner lies on the face of `wall` past its end, so it would cut the end on a slant that no other
 * wall covers. In a wedge that is not acute the shared corner stays, because a square end would open
 * a notch. It also stays where it lies past the free end of `wall`, a stub too short to reach it.
 */
function staysSquare(wedge: Wedge, wall: Spoke, shared: Point): boolean {
  const { spoke, neighbor } = wedge
  const isAcute = dot(spoke.out, neighbor.out) > ANGLE_TOLERANCE_RAD
  const isAsThick = wall.half >= Math.max(spoke.half, neighbor.half)
  if (!isAcute || !isAsThick || isPastFreeEnd(wall, shared)) return false
  return thinnerWallPast(wedge, wall) !== undefined
}

/**
 * Where `wall` ends in a wedge without a shared corner when a thinner wall goes on from the other
 * wall: on the face of that thinner wall. A square end there would leave a notch open beside the
 * step. Null where no thinner wall goes on, where the crossing lies past the miter limit, and
 * where `wall` is the thicker one of two that both go on thinner.
 */
function cornerOnThinnerWall(wedge: Wedge, wall: Spoke): Point | null {
  const { vertex, spoke, neighbor } = wedge
  const [other, side] = wall === spoke ? [neighbor, 1] : [spoke, -1]
  const thinner = thinnerWallPast(wedge, other)
  if (thinner === undefined) return null
  if (wall.half > other.half && thinnerWallPast(wedge, wall) !== undefined) return null
  const face = shift(vertex, leftPerp(wall.out), side * wall.half)
  const thinnerFace = shift(vertex, leftPerp(thinner.out), side * thinner.half)
  const corner = lineIntersection(face, wall.out, thinnerFace, thinner.out)
  const limit = MITER_LIMIT * Math.max(wall.half, other.half)
  if (corner === null || distance(vertex, corner) > limit) return null
  return cornerWithinFreeEnds({ ...wedge, spoke: wall, neighbor: thinner }, corner)
}

/** The thinner wall that goes on from `spoke` in a straight line past the junction, if any. */
function thinnerWallPast({ vertex, fan }: Wedge, wall: Spoke): Spoke | undefined {
  return fan.find((other) => other.half < wall.half && isInLine(vertex, wall, other))
}

/**
 * The wedge's shared miter point when it is non-null and within the miter limit, else null.
 * The larger half-thickness sets the limit, so a thin wall reaches the corner of a thick one.
 * At a slight bend that no wall goes on from at its own thickness or more, the smaller one does:
 * a shared corner there would draw the step between the two faces as a long diagonal. Where a
 * thinner wall goes on there, the thick wall ends square and the partition ends on the face of the
 * thinner wall. Where only two walls meet, a corner past the smaller limit is also dropped when it
 * lies past a free end: it would cut the end of the thick wall on a slant beside a thin wall too
 * short to cover it.
 */
function sharedMiterPoint(wedge: Wedge, miter: Point | null): Point | null {
  if (miter === null) return null
  const { vertex, fan, spoke, neighbor } = wedge
  const smallerLimit = MITER_LIMIT * Math.min(spoke.half, neighbor.half)
  const largerLimit = MITER_LIMIT * Math.max(spoke.half, neighbor.half)
  const keepsStep = isSlightBend(wedge) && !goesOn(wedge, spoke) && !goesOn(wedge, neighbor)
  const reach = distance(vertex, miter)
  if (reach > (keepsStep ? smallerLimit : largerLimit)) return null
  if (fan.length >= MIN_PIECES_PAST_A_CORNER) return cornerWithinFreeEnds(wedge, miter)
  return reach > smallerLimit && isPastShortEnd(wedge, miter) ? null : miter
}

/**
 * Whether the miter lies farther along the line of a wall with a free end than that wall is long.
 * The two miters of a two-wall junction lie opposite each other, so the distance counts in both
 * directions and both sides of the junction get the same answer.
 */
function isPastShortEnd({ vertex, spoke, neighbor }: Wedge, miter: Point): boolean {
  return [spoke, neighbor].some(
    ({ endsFree, far, out }) =>
      endsFree &&
      Math.abs(dot(subtract(miter, vertex), out)) > distance(vertex, far) + LENGTH_TOLERANCE_MM,
  )
}

/**
 * The miter, or, where it lies past the free end of one of the two walls, the point where the
 * cap of that end meets the face of the other wall. The miter stays where neither cap meets the
 * face of the other wall.
 */
function cornerWithinFreeEnds({ spoke, neighbor }: Wedge, miter: Point): Point {
  return capCorner(spoke, neighbor, miter) ?? capCorner(neighbor, spoke, miter) ?? miter
}

/**
 * Where the cap of `wall` meets the face of `other` when the miter lies past the free end of
 * `wall`. Null where the cap misses that face, also because `other` ends before it gets there: a
 * corner past that end would cut a piece off `other`.
 */
function capCorner(wall: Spoke, other: Spoke, miter: Point): Point | null {
  if (!isPastFreeEnd(wall, miter)) return null
  const onCap = lineIntersection(wall.far, leftPerp(wall.out), miter, other.out)
  if (onCap === null || distance(onCap, wall.far) > wall.half) return null
  return isPastFreeEnd(other, onCap) ? null : onCap
}

/** Whether `point` lies farther out than the free end of `wall`. */
function isPastFreeEnd({ endsFree, far, out }: Spoke, point: Point): boolean {
  return endsFree && dot(subtract(point, far), out) > LENGTH_TOLERANCE_MM
}

/** Whether the wedge's two walls turn by less than the slight bend; a turn of exactly that joins. */
function isSlightBend({ spoke, neighbor }: Wedge): boolean {
  return turnsSlightly(negate(spoke.out), neighbor.out)
}

/** Whether the unit direction `onward` turns by less than the slight bend from `along`. */
export function turnsSlightly(along: Point, onward: Point): boolean {
  return dot(along, onward) > Math.cos(SLIGHT_BEND_RAD - ANGLE_TOLERANCE_RAD)
}

/** Whether `spoke` goes on in a straight line past the junction, at its own thickness or more. */
function goesOn({ vertex, fan }: Wedge, spoke: Spoke): boolean {
  return fan.some((other) => other.half >= spoke.half && isInLine(vertex, spoke, other))
}

/**
 * Whether `other` leaves the junction opposite to `spoke`. A junction on a wall can lie off its
 * line by the length tolerance, so the same tolerance decides here.
 */
function isInLine(vertex: Point, spoke: Spoke, other: Spoke): boolean {
  return pointOnSegment(vertex, spoke.far, other.far, LENGTH_TOLERANCE_MM)
}

/** A corner to write: the side direction that selects `+normal`/`-normal`, and its point. */
export interface CornerTarget {
  sideDir: Point
  point: Point
}

/** Write `target.point` to the spoke's corner on the side `target.sideDir` selects. */
export function assignCorner(result: WallFootprint[], spoke: Spoke, target: CornerTarget): void {
  const footprint = result[spoke.edgeIndex] as WallFootprint
  const isPlus = dot(target.sideDir, spoke.normal) > 0
  if (spoke.atA) {
    if (isPlus) footprint.aPlus = target.point
    else footprint.aMinus = target.point
    return
  }
  if (isPlus) footprint.bPlus = target.point
  else footprint.bMinus = target.point
}
