import { polygonPerimeter } from '../geometry/polygon'
import { type PlanEdge, ringEdges } from '../geometry/ring-edges'
import { lineIntersection, pointOnSegment, segmentIntersection } from '../geometry/segment'
import { FILL_CORNER_MATCH_MM, isDegenerateFace, LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { dot, leftPerp, subtract } from '../geometry/vector'
import type { Point } from '../model/types'
import { canonicalOuterLoop, signedArea } from '../scene/winding'

import { type FanOptions, junctionFans, type JunctionFans } from './junction-fans'
import { projectOntoLine } from './overlapping-endpoints'
import type { JunctionEnds, WallEnd } from './thin-wall-ends'
import { resolveWallEnds } from './wall-footprint'
import type { PlanarGraph } from './wall-graph'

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
  /** The edges whose walls end on the face of a thicker wall there. Absent where none does. */
  edgesOnFaces?: number[]
}

/** A junction gets a fill only where this many or more walls meet. */
const MIN_FILL_INCIDENCE = 3

/**
 * The plan-view fill polygons for every junction where three or more walls meet whose
 * uncovered core has area, read from the resolved corners the walls stop at. A free
 * end and a two-way corner yield no fill (the wall prisms already join those solid).
 * An edge that is buried in the other walls does not count as a wall there, and neither does one
 * that ends on a face beside the corner. Two such ends that overlap on the face leave a fill of
 * their own (ADR-0331, decision 3).
 * `thicknessByEdge[i]` is the thickness of the wall on edge `i`. The polygon's points
 * are the corners of `wallFootprints`, so the fill abuts each wall along its near edge.
 * With `options.fans`, each junction's order comes from the map; without it the fans
 * are computed here.
 */
export function junctionFills(
  graph: PlanarGraph,
  thicknessByEdge: number[],
  options?: FanOptions,
): JunctionFill[] {
  const fans = options?.fans ?? junctionFans(graph)
  return fillsOf(fans, resolveWallEnds(graph, thicknessByEdge, fans).endsAt)
}

/** The fills of a floor whose wall ends are resolved. */
export function fillsOf(
  fans: JunctionFans,
  endsAt: ReadonlyMap<number, JunctionEnds>,
): JunctionFill[] {
  return [...endsAt].flatMap(([junction, { corner, onFaces, faceFills }]) => {
    const cores = corner.length < MIN_FILL_INCIDENCE ? [] : simpleLoops(coreRing(corner))
    const edgeIndexes = fans.get(junction) as readonly number[]
    const edgesOnFaces = onFaces.map(({ spoke }) => spoke.edgeIndex)
    return [...cores, ...faceFills]
      .filter((ring) => !isDegenerateFace(Math.abs(signedArea(ring)), polygonPerimeter(ring)))
      .map((ring) => ({
        polygon: canonicalOuterLoop(ring),
        edgeIndexes: [...edgeIndexes].sort((left, right) => left - right),
        ...(edgesOnFaces.length > 0 && { edgesOnFaces }),
      }))
  })
}

/**
 * The uncovered core ring of a corner: take its wall ends in counterclockwise order and
 * join each adjacent pair of near edges (caps). A pair adds one point where the caps meet and
 * two where they do not, so the ring runs along the caps and never past them.
 * It can cross itself.
 */
function coreRing(corner: readonly WallEnd[]): Point[] {
  return corner.flatMap((end, index) =>
    pointsBetweenCaps(end, corner[(index + 1) % corner.length] as WallEnd),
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
function pointsBetweenCaps(a: WallEnd, b: WallEnd): Point[] {
  const crossing = lineIntersection(a.ccwCorner, capLine(a), b.ccwCorner, capLine(b))
  if (crossing !== null && isOnCap(crossing, a) && isOnCap(crossing, b)) return [crossing]
  const between = subtract(b.cwCorner, a.ccwCorner)
  if ([a, b].some((cap) => runsAlongFaces(between, cap))) return [a.ccwCorner, b.cwCorner]
  const footOnA = footOnCap(b.cwCorner, a)
  if (footOnA !== null) return [footOnA, b.cwCorner]
  return [a.ccwCorner, footOnCap(a.ccwCorner, b) ?? b.cwCorner]
}

/** The direction of a cap, from its counter-clockwise-side corner to the other one. */
function capLine(cap: WallEnd): Point {
  return subtract(cap.cwCorner, cap.ccwCorner)
}

function isOnCap(point: Point, cap: WallEnd): boolean {
  return pointOnSegment(point, cap.ccwCorner, cap.cwCorner, LENGTH_TOLERANCE_MM)
}

/** Whether a step runs in the direction of the wall's faces, within the length tolerance. */
function runsAlongFaces(step: Point, cap: WallEnd): boolean {
  return Math.abs(dot(step, leftPerp(cap.spoke.out))) <= LENGTH_TOLERANCE_MM
}

/** The foot of the perpendicular from `point` to the line of `cap`, or null where it misses the cap. */
function footOnCap(point: Point, cap: WallEnd): Point | null {
  const foot = projectOntoLine(point, { start: cap.ccwCorner, end: cap.cwCorner })
  return isOnCap(foot, cap) ? foot : null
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
