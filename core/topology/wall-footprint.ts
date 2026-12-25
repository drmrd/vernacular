import { distance } from '../geometry/point'
import { lineIntersection, pointOnSegment } from '../geometry/segment'
import { ANGLE_TOLERANCE_RAD, LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { dot, leftNormal, leftPerp, negate, shift, subtract, unit } from '../geometry/vector'
import type { Point } from '../model/types'

import { type FanOptions, isSelfLoop, junctionFans } from './junction-fans'
import type { GraphEdge, PlanarGraph } from './wall-graph'

export { incidentEdgesWithoutLoops, vertexIncidence } from './junction-fans'

/**
 * The plan-space footprint of one wall edge: its four ground-plane corners, two at
 * each endpoint. `aPlus` and `bPlus` sit on the edge's `+normal` (interior) side,
 * `aMinus` and `bMinus` on its `-normal` (exterior) side, where the normal is the
 * left-hand normal of the edge direction `a -> b`. A square end's corners are the
 * endpoint offset by half the wall thickness to each side; a mitered end's corners
 * are where this edge's face lines cross its neighbor's in the junction fan.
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
 * vertex, its far end, its half-thickness, whether the vertex is the edge's `a` end, the
 * edge's global `+normal`, and the edge's index into the footprint result.
 */
interface Spoke {
  edgeIndex: number
  atA: boolean
  out: Point
  far: Point
  half: number
  normal: Point
}

/**
 * The open ground between a spoke and its counter-clockwise neighbor at a vertex, with the
 * `fan` of all spokes there.
 */
interface Wedge {
  vertex: Point
  fan: readonly Spoke[]
  spoke: Spoke
  neighbor: Spoke
}

/** Per-call lookups shared while resolving every junction fan into footprints. */
interface FanContext {
  graph: PlanarGraph
  thicknessByEdge: number[]
  result: WallFootprint[]
}

/**
 * A miter that would reach past this multiple of the larger half-thickness of its two
 * walls comes from a corner too acute to cut cleanly, so both ends fall back to a square
 * cap rather than draw a long spike. At a slight bend the smaller half-thickness counts
 * (ADR-0320, rule 8).
 */
export const MITER_LIMIT = 4

const EIGHTH_TURN_DIVISOR = 4

/** Two walls that turn by less than this meet at a slight bend. */
const SLIGHT_BEND_RAD = Math.PI / EIGHTH_TURN_DIVISOR

/**
 * The plan-space footprint of every edge in a floor's wall graph, in the graph's
 * edge order. `thicknessByEdge[i]` is the thickness of the wall on edge `i`. Each
 * junction vertex is resolved as a fan of its incident edges, sharing one miter
 * point per wedge between angular neighbors so the walls tile the joint at any
 * incidence; a free end, a collinear continuation, and an over-limit acute wedge
 * fall back to each wall's own square face-offset point. With `options.fans`, each
 * junction's order comes from the map; without it the fans are computed here.
 */
export function wallFootprints(
  graph: PlanarGraph,
  thicknessByEdge: number[],
  options?: FanOptions,
): WallFootprint[] {
  const result = graph.edges.map((edge, index) =>
    squareFootprint(graph, edge, thicknessByEdge[index] ?? 0),
  )
  const context: FanContext = { graph, thicknessByEdge, result }
  for (const [vertexIndex, edgeIndexes] of options?.fans ?? junctionFans(graph)) {
    resolveVertex(context, vertexIndex, edgeIndexes)
  }
  return result
}

/**
 * The square footprint: each endpoint offset by half the thickness to both sides. An edge
 * from a junction to itself has no direction, so its four corners sit at the junction.
 */
function squareFootprint(graph: PlanarGraph, edge: GraphEdge, thickness: number): WallFootprint {
  const a = graph.vertices[edge.a] as Point
  const b = graph.vertices[edge.b] as Point
  if (isSelfLoop(edge)) return { aPlus: a, aMinus: a, bPlus: a, bMinus: a }
  const normal = leftNormal(a, b)
  const half = thickness / 2
  return {
    aPlus: shift(a, normal, half),
    aMinus: shift(a, normal, -half),
    bPlus: shift(b, normal, half),
    bMinus: shift(b, normal, -half),
  }
}

/**
 * Resolve one vertex's fan, writing each incident edge's corners at the vertex into
 * `context.result`. A vertex with fewer than two incident edges keeps its square
 * default. The fan arrives counterclockwise, so each spoke pairs with its neighbor.
 */
function resolveVertex(
  context: FanContext,
  vertexIndex: number,
  edgeIndexes: readonly number[],
): void {
  if (edgeIndexes.length < 2) return
  const vertex = context.graph.vertices[vertexIndex] as Point
  const spokes = buildSpokes(context, vertexIndex, edgeIndexes)
  for (const [index, spoke] of spokes.entries()) {
    const neighbor = spokes[(index + 1) % spokes.length] as Spoke
    resolveWedge(context.result, { vertex, fan: spokes, spoke, neighbor })
  }
}

/** The spokes of a vertex: one per incident edge, leaving the vertex outward. */
function buildSpokes(
  context: FanContext,
  vertexIndex: number,
  edgeIndexes: readonly number[],
): Spoke[] {
  const vertex = context.graph.vertices[vertexIndex] as Point
  return edgeIndexes.map((edgeIndex) => {
    const edge = context.graph.edges[edgeIndex] as GraphEdge
    const atA = edge.a === vertexIndex
    const far = context.graph.vertices[atA ? edge.b : edge.a] as Point
    // `a` and `b` are the edge's canonical endpoints, fixing the global `leftNormal(a, b)`
    // direction; `vertex`/`far` are the same two points ordered from this junction outward.
    const a = context.graph.vertices[edge.a] as Point
    const b = context.graph.vertices[edge.b] as Point
    return {
      edgeIndex,
      atA,
      out: unit(subtract(far, vertex)),
      far,
      half: (context.thicknessByEdge[edgeIndex] ?? 0) / 2,
      normal: leftNormal(a, b),
    }
  })
}

/**
 * Resolve a wedge: the shared miter point of its two bordering face lines, or each
 * wall's own face-offset point when the faces are parallel (collinear) or the miter
 * runs past the limit. The miter is the crossing of the counter-clockwise spoke's
 * `+leftPerp` face and the clockwise neighbor's `-leftPerp` face.
 */
function resolveWedge(result: WallFootprint[], wedge: Wedge): void {
  const spokeSide = leftPerp(wedge.spoke.out)
  const neighborSide = leftPerp(wedge.neighbor.out)
  const spokeFace = shift(wedge.vertex, spokeSide, wedge.spoke.half)
  const neighborFace = shift(wedge.vertex, neighborSide, -wedge.neighbor.half)
  const miter = lineIntersection(spokeFace, wedge.spoke.out, neighborFace, wedge.neighbor.out)
  const shared = sharedMiterPoint(wedge, miter)
  assignCorner(result, wedge.spoke, {
    sideDir: spokeSide,
    point: shared ?? spokeFace,
  })
  assignCorner(result, wedge.neighbor, {
    sideDir: negate(neighborSide),
    point: shared ?? neighborFace,
  })
}

/**
 * The wedge's shared miter point when it is non-null and within the miter limit, else null.
 * The larger half-thickness sets the limit, so a thin wall reaches the corner of a thick one.
 * At a slight bend that no wall goes on from, the smaller one does: a shared corner there
 * would draw the step between the two faces as a long diagonal.
 */
function sharedMiterPoint(wedge: Wedge, miter: Point | null): Point | null {
  if (miter === null) return null
  const { spoke, neighbor } = wedge
  const keepsStep = isSlightBend(wedge) && !goesOn(wedge, spoke) && !goesOn(wedge, neighbor)
  const half = keepsStep ? Math.min(spoke.half, neighbor.half) : Math.max(spoke.half, neighbor.half)
  if (distance(wedge.vertex, miter) > MITER_LIMIT * half) return null
  return miter
}

/** Whether the wedge's two walls turn by less than the slight bend; a turn of exactly that joins. */
function isSlightBend({ spoke, neighbor }: Wedge): boolean {
  const turnCosine = -dot(spoke.out, neighbor.out)
  return turnCosine > Math.cos(SLIGHT_BEND_RAD - ANGLE_TOLERANCE_RAD)
}

/**
 * Whether `spoke` goes on in a straight line past the junction. A junction on a wall can lie off
 * its line by the length tolerance, so the same tolerance decides here.
 */
function goesOn({ vertex, fan }: Wedge, spoke: Spoke): boolean {
  return fan.some((other) => pointOnSegment(vertex, spoke.far, other.far, LENGTH_TOLERANCE_MM))
}

/** A corner to write: the side direction that selects `+normal`/`-normal`, and its point. */
interface CornerTarget {
  sideDir: Point
  point: Point
}

/** Write `target.point` to the spoke's corner on the side `target.sideDir` selects. */
function assignCorner(result: WallFootprint[], spoke: Spoke, target: CornerTarget): void {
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
