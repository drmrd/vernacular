import { polygonPerimeter } from '../geometry/polygon'
import { type PlanEdge, ringEdges } from '../geometry/ring-edges'
import { lineIntersection, pointOnSegment, segmentIntersection } from '../geometry/segment'
import { FILL_CORNER_MATCH_MM, isDegenerateFace, LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { dot, leftNormal, leftPerp, negate, subtract, unit } from '../geometry/vector'
import type { Point } from '../model/types'
import { canonicalOuterLoop, signedArea } from '../scene/winding'

import { type FanGraph, type FanMember, standingFan } from './buried-wall-ends'
import type { GraphEdge, PlanarGraph } from './wall-graph'
import { type FanOptions, junctionFans } from './junction-fans'
import { projectOntoLine } from './overlapping-endpoints'
import { isPointFootprint, type WallFootprint, wallFootprints } from './wall-footprint'

/** Optional input of `junctionFills`: fans and footprints a caller has already derived. */
interface FillOptions extends FanOptions {
  readonly footprints?: readonly WallFootprint[]
}

/**
 * A part of the plan-space core a junction leaves uncovered, ready to be filled. The core is
 * the ring of resolved wall-footprint corners around the junction vertex, read off the same
 * corners the walls stop at. Where that ring crosses itself, the junction has one fill for each
 * of its loops, and all of them list the same `edgeIndexes`: the graph edges incident to that
 * vertex (its source walls), an edge that is buried there included.
 */
export interface JunctionFill {
  /**
   * A closed ring that does not cross itself, of footprint corners and crossings of the core
   * ring. It runs counterclockwise, so the sides built along it face outward.
   */
  polygon: Point[]
  /**
   * Indices into {@link PlanarGraph.edges} of the walls meeting at the vertex, ascending.
   * The ascending order is load-bearing: the engine keys each fill mesh by these indexes
   * joined in order, and the near-wall fade matches that key against its own groups.
   */
  edgeIndexes: number[]
}

/**
 * One incident edge as seen from a junction vertex: its outgoing unit direction from
 * the vertex, whether the edge meets the fan with its `a` end, the edge's global `+normal`,
 * and the edge's index into the footprint result.
 */
interface Spoke {
  edgeIndex: number
  atA: boolean
  out: Point
  normal: Point
}

/** A junction gets a fill only where this many or more walls meet. */
const MIN_FILL_INCIDENCE = 3

/**
 * The plan-view fill polygons for every junction where three or more walls meet whose
 * uncovered core has area, read from the resolved corners the walls stop at. A free
 * end and a two-way corner yield no fill (the wall prisms already join those solid).
 * An edge that is buried in the other walls does not count as a wall there.
 * `thicknessByEdge[i]` is the thickness of the wall on edge `i`. The polygon's points
 * are read from `wallFootprints`, so the fill abuts each wall along its near edge.
 * With `options.fans`, each junction's order comes from the map; without it the fans
 * are computed here and shared with the footprints. With `options.footprints`, those
 * footprints are read instead of being derived again.
 */
export function junctionFills(
  graph: PlanarGraph,
  thicknessByEdge: number[],
  options?: FillOptions,
): JunctionFill[] {
  const fans = options?.fans ?? junctionFans(graph)
  const context: FillContext = {
    graph,
    fans,
    footprints: options?.footprints ?? wallFootprints(graph, thicknessByEdge, { fans }),
  }
  const fills: JunctionFill[] = []
  const isBuried = (edgeIndex: number): boolean =>
    isPointFootprint(context.footprints[edgeIndex] as WallFootprint)
  for (const [vertexIndex, edgeIndexes] of fans) {
    const standing = standingFan(context, vertexIndex, isBuried)
    if (standing.length < MIN_FILL_INCIDENCE) continue
    for (const polygon of simpleLoops(coreRing(context, vertexIndex, standing))) {
      if (isDegenerateFace(Math.abs(signedArea(polygon)), polygonPerimeter(polygon))) continue
      fills.push({
        polygon: canonicalOuterLoop(polygon),
        edgeIndexes: [...edgeIndexes].sort((left, right) => left - right),
      })
    }
  }
  return fills
}

/** Per-call lookups shared while reading every junction's core ring. */
interface FillContext extends FanGraph {
  footprints: readonly WallFootprint[]
}

/**
 * The uncovered core ring around a junction vertex: take its incident spokes in
 * counterclockwise fan order, read each wall's near edge (cap) at the vertex, then
 * join each adjacent pair of caps. A pair adds one point where the caps meet and two
 * where they do not, so the ring runs along the caps and never past them.
 * It can cross itself.
 */
function coreRing(
  context: FillContext,
  vertexIndex: number,
  members: readonly FanMember[],
): Point[] {
  const spokes = members.map((member) => spokeAt(context.graph, member, vertexIndex))
  const caps = spokes.map((spoke) =>
    wallCap(context.footprints[spoke.edgeIndex] as WallFootprint, spoke),
  )
  return caps.flatMap((cap, index) =>
    pointsBetweenCaps(cap, caps[(index + 1) % caps.length] as WallCap),
  )
}

/**
 * The loops of a ring, split where two of its edges cross. A triangulation drops a loop of a
 * ring that crosses itself, and the signed areas of its loops can cancel.
 */
export function simpleLoops(points: Point[]): Point[][] {
  const ring = dedupeAdjacent(points)
  const edges = ringEdges(ring)
  for (const [index, edge] of edges.entries()) {
    for (let later = index + 2; later < edges.length; later += 1) {
      const other = edges[later] as PlanEdge
      const areNeighbors = index === 0 && later === edges.length - 1
      const crossing = segmentIntersection(edge.from, edge.to, other.from, other.to)
      if (areNeighbors || crossing === null) continue
      const loop = [crossing, ...ring.slice(index + 1, later + 1)]
      const rest = [...ring.slice(0, index + 1), crossing, ...ring.slice(later + 1)]
      return [loop, rest].flatMap(simpleLoops)
    }
  }
  return [ring]
}

/**
 * A wall's near edge at a junction vertex: the footprint corners on the spoke's
 * counter-clockwise (`+leftPerp(spoke.out)`) and clockwise (`-leftPerp(spoke.out)`) sides,
 * and the unit direction `out` in which the wall's faces leave the vertex.
 */
interface WallCap {
  out: Point
  ccwCorner: Point
  cwCorner: Point
}

/** Read a wall's near edge at the vertex from its footprint corners on each side. */
function wallCap(footprint: WallFootprint, spoke: Spoke): WallCap {
  return {
    out: spoke.out,
    ccwCorner: cornerOf(footprint, spoke, leftPerp(spoke.out)),
    cwCorner: cornerOf(footprint, spoke, negate(leftPerp(spoke.out))),
  }
}

/**
 * The ring points that join the caps of two angularly-adjacent spokes, with `a` the
 * counter-clockwise-earlier spoke and `b` its counter-clockwise neighbor.
 *
 * Where the two caps meet, that is their one common point: the shared miter for a clean
 * wedge, the near-vertex crossing for an acute wedge where the walls overlap. Cap lines
 * that cross only past the end of a cap would take the fill outside the walls. The ring
 * then joins the two corners that bound this wedge (`a`'s counter-clockwise-side corner and
 * `b`'s clockwise-side corner). It goes from corner to corner where that line runs along a
 * face of one of the walls, because a step square to a cap would leave a gap beside that
 * face. Elsewhere it goes to one corner straight from the cap of the other wall, or from
 * corner to corner where neither corner lies square to the other cap.
 */
function pointsBetweenCaps(a: WallCap, b: WallCap): Point[] {
  const crossing = lineIntersection(a.ccwCorner, capLine(a), b.ccwCorner, capLine(b))
  if (crossing !== null && isOnCap(crossing, a) && isOnCap(crossing, b)) return [crossing]
  const between = subtract(b.cwCorner, a.ccwCorner)
  if ([a, b].some((cap) => runsAlongFaces(between, cap))) return [a.ccwCorner, b.cwCorner]
  const footOnA = footOnCap(b.cwCorner, a)
  if (footOnA !== null) return [footOnA, b.cwCorner]
  return [a.ccwCorner, footOnCap(a.ccwCorner, b) ?? b.cwCorner]
}

/** The direction of a cap, from its counter-clockwise-side corner to the other one. */
function capLine(cap: WallCap): Point {
  return subtract(cap.cwCorner, cap.ccwCorner)
}

function isOnCap(point: Point, cap: WallCap): boolean {
  return pointOnSegment(point, cap.ccwCorner, cap.cwCorner, LENGTH_TOLERANCE_MM)
}

/** Whether a step runs in the direction of the wall's faces, within the length tolerance. */
function runsAlongFaces(step: Point, cap: WallCap): boolean {
  return Math.abs(dot(step, leftPerp(cap.out))) <= LENGTH_TOLERANCE_MM
}

/** The foot of the perpendicular from `point` to the line of `cap`, or null where it misses the cap. */
function footOnCap(point: Point, cap: WallCap): Point | null {
  const foot = projectOntoLine(point, { start: cap.ccwCorner, end: cap.cwCorner })
  return isOnCap(foot, cap) ? foot : null
}

/** Build one spoke: the edge's outgoing direction from the vertex and its global normal. */
function spokeAt(graph: PlanarGraph, { edgeIndex, end }: FanMember, vertexIndex: number): Spoke {
  const edge = graph.edges[edgeIndex] as GraphEdge
  const atA = edge.a === end
  const vertex = graph.vertices[vertexIndex] as Point
  const far = graph.vertices[atA ? edge.b : edge.a] as Point
  // `a` and `b` are the edge's canonical endpoints, fixing the global `leftNormal(a, b)`.
  const a = graph.vertices[edge.a] as Point
  const b = graph.vertices[edge.b] as Point
  return { edgeIndex, atA, out: unit(subtract(far, vertex)), normal: leftNormal(a, b) }
}

/**
 * Read the footprint corner on the side `sideDir` selects: whichever of the spoke's
 * `+normal`/`-normal` corners at its vertex end lies on that side. This inverts the
 * footprint pass's corner assignment, so the fill reads the corners the walls committed.
 */
function cornerOf(footprint: WallFootprint, spoke: Spoke, sideDir: Point): Point {
  const isPlus = dot(sideDir, spoke.normal) > 0
  if (spoke.atA) return isPlus ? footprint.aPlus : footprint.aMinus
  return isPlus ? footprint.bPlus : footprint.bMinus
}

/** Drop each point equal (within epsilon) to the one before it, and the last if it equals the first. */
function dedupeAdjacent(points: Point[]): Point[] {
  const deduped: Point[] = []
  for (const point of points) {
    const previous = deduped[deduped.length - 1]
    if (previous === undefined || !samePoint(previous, point)) deduped.push(point)
  }
  const first = deduped[0]
  const last = deduped[deduped.length - 1]
  if (deduped.length > 1 && first !== undefined && last !== undefined && samePoint(first, last)) {
    deduped.pop()
  }
  return deduped
}

/** Whether two points are the same footprint corner, within epsilon. */
function samePoint(a: Point, b: Point): boolean {
  return Math.abs(a.x - b.x) < FILL_CORNER_MATCH_MM && Math.abs(a.y - b.y) < FILL_CORNER_MATCH_MM
}
