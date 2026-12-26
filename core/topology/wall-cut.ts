import { convexParts } from '../geometry/convex-parts'
import { subtractConvexPolygons } from '../geometry/convex-subtract'
import { distance } from '../geometry/point'
import { pointOnSegment } from '../geometry/segment'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { leftPerp, shift, subtract, unit } from '../geometry/vector'
import {
  normalizedGaps,
  type WallFaceGap,
  wallFaceGeometry,
  type WallFaceStretch,
} from '../geometry/wall-face'
import type { Point } from '../model/types'
import { canonicalOuterLoop } from '../scene/winding'

import { type JunctionFill, junctionFills, simpleLoops } from './junction-fill'
import { junctionFans } from './junction-fans'
import { openingFootprint } from './openings'
import { isPointFootprint, type WallFootprint, wallFootprints } from './wall-footprint'
import type { GraphEdge, PlanarGraph } from './wall-graph'

/** The walls of a floor to cut: each list has one entry per edge of the graph, in its order. */
interface WallCutInput {
  readonly graph: PlanarGraph
  readonly thicknessByEdge: number[]
  /** The clear spans of each edge, as distances along it from its `a` end. They may lie past its ends. */
  readonly gapsByEdge: readonly (readonly WallFaceGap[])[]
}

/** What a horizontal cut through the walls of a floor shows. */
export interface WallCut {
  /** The stretches of each graph edge that its gaps leave standing, in the order of the graph. */
  readonly stretches: readonly WallFaceStretch[][]
  /**
   * The cut material of all walls and junctions, as rings that do not cross themselves. All of
   * them run counterclockwise, so one path with every ring fills whole where two of them overlap.
   */
  readonly solid: readonly Point[][]
}

/**
 * Cuts the walls of a floor. The pieces of the walls that meet at a junction can stop short of
 * each other and leave a core open between them. `junctionFills` closes it, here as in the 3D
 * walls (ADR-0082), less the openings that lie across the junction.
 */
export function cutWalls(input: WallCutInput): WallCut {
  const { graph, thicknessByEdge, gapsByEdge } = input
  const fans = junctionFans(graph)
  const footprints = wallFootprints(graph, thicknessByEdge, { fans })
  const stretches = graph.edges.map((edge, index) =>
    wallFaceGeometry({
      ...edgeRun(graph, edge),
      corners: footprints[index] as WallFootprint,
      gaps: gapsOf(gapsByEdge, index),
    }),
  )
  const pieces = stretches.flat().flatMap(({ poche }) => simpleLoops([...poche]))
  const cores = junctionFills(graph, thicknessByEdge, { fans, footprints }).flatMap((fill) =>
    clearOfOpenings({ ...input, footprints, fill, junction: junctionOf(graph, fill) }),
  )
  return { stretches, solid: [...pieces.map(canonicalOuterLoop), ...cores] }
}

function gapsOf(gapsByEdge: WallCutInput['gapsByEdge'], edgeIndex: number): readonly WallFaceGap[] {
  return gapsByEdge[edgeIndex] as readonly WallFaceGap[]
}

interface EdgeRun {
  readonly start: Point
  readonly end: Point
}

function edgeRun(graph: PlanarGraph, edge: GraphEdge): EdgeRun {
  return { start: graph.vertices[edge.a] as Point, end: graph.vertices[edge.b] as Point }
}

/** The core of a junction to cut openings out of, with the walls that meet there. */
interface Core extends WallCutInput {
  readonly footprints: readonly WallFootprint[]
  readonly fill: JunctionFill
  /** Index into the vertices of the graph. */
  readonly junction: number
}

/**
 * The parts of a junction fill outside the openings of the walls that run on through the junction.
 * A wall that ends there can hold an opening that starts inside the others, and they stay whole.
 */
function clearOfOpenings(core: Core): Point[][] {
  const { polygon, edgeIndexes } = core.fill
  const openings = edgeIndexes
    .flatMap((edgeIndex) => openingsReaching(core, edgeIndex))
    .filter(({ edgeIndex }) => runsOn(core, edgeIndex))
    .map(({ body }) => body)
  return openings.length === 0
    ? [polygon]
    : convexParts(polygon).flatMap((part) => subtractConvexPolygons(part, openings))
}

/** The junction of a fill: the one vertex that all its edges share. */
export function junctionOf({ edges }: PlanarGraph, { edgeIndexes }: JunctionFill): number {
  const { a, b } = edges[edgeIndexes[0] as number] as GraphEdge
  const isShared = edgeIndexes.every((index) => {
    const edge = edges[index] as GraphEdge
    return edge.a === a || edge.b === a
  })
  return isShared ? a : b
}

/** Whether another standing wall of the junction goes on in a straight line from the edge. */
function runsOn({ graph, footprints, fill, junction }: Core, edgeIndex: number): boolean {
  const farPoint = (index: number): Point => {
    const { a, b } = graph.edges[index] as GraphEdge
    return graph.vertices[a === junction ? b : a] as Point
  }
  return fill.edgeIndexes
    .filter((index) => !isPointFootprint(footprints[index] as WallFootprint))
    .some((index) =>
      pointOnSegment(
        graph.vertices[junction] as Point,
        farPoint(edgeIndex),
        farPoint(index),
        LENGTH_TOLERANCE_MM,
      ),
    )
}

interface OpeningBody {
  readonly edgeIndex: number
  /** A rectangle as deep as the wall is thick. */
  readonly body: Point[]
}

/** The openings of an edge that come nearer to the junction than the farthest corner of the fill. */
function openingsReaching(core: Core, edgeIndex: number): OpeningBody[] {
  const { graph, fill, junction } = core
  const edge = graph.edges[edgeIndex] as GraphEdge
  const { start, end } = edgeRun(graph, edge)
  const center = graph.vertices[junction] as Point
  const reach = Math.max(...fill.polygon.map((corner) => distance(center, corner)))
  const length = distance(start, end)
  const along = unit(subtract(end, start))
  const thickness = core.thicknessByEdge[edgeIndex] as number
  return normalizedGaps(length, gapsOf(core.gapsByEdge, edgeIndex))
    .filter(({ from, to }) => (edge.a === junction ? from : length - to) < reach)
    .map(({ from, to }) => {
      const middle = shift(start, along, (from + to) / 2)
      const body = openingFootprint(middle, along, leftPerp(along), to - from, thickness)
      return { edgeIndex, body }
    })
}
