import { clipToHalfPlanes, insideHalfPlanes } from '../geometry/convex-clip'
import { convexParts } from '../geometry/convex-parts'
import { subtractConvexPolygons } from '../geometry/convex-subtract'
import { distance } from '../geometry/point'
import { pointOnSegment } from '../geometry/segment'
import { LENGTH_TOLERANCE_MM, WALL_FACE_DEGENERATE_LENGTH_MM } from '../geometry/tolerance'
import { leftPerp, shift, subtract, unit } from '../geometry/vector'
import { normalizedGaps, type WallFaceGap } from '../geometry/wall-face'
import type { Point } from '../model/types'

import { type JunctionFill, simpleLoops } from './junction-fill'
import { openingFootprint } from './openings'
import { isPointFootprint, type WallFootprint } from './wall-footprint'
import type { GraphEdge, PlanarGraph } from './wall-graph'

/** The walls of a floor to cut: each list has one entry per edge of the graph, in its order. */
export interface WallCutInput {
  readonly graph: PlanarGraph
  readonly thicknessByEdge: number[]
  /** The clear spans of each edge, as distances along it from its `a` end. They may lie past its ends. */
  readonly gapsByEdge: readonly (readonly WallFaceGap[])[]
}

/** The fill of a junction to cut openings out of, with the walls of its floor. */
export interface JunctionOpeningInput extends WallCutInput {
  readonly footprints: readonly WallFootprint[]
  readonly fill: JunctionFill
}

/** The ground of an opening beside a junction. Every piece is convex and counterclockwise. */
export interface OpeningGround {
  readonly edgeIndex: number
  /** Index into the gaps of the edge. */
  readonly gapIndex: number
  /** The pieces that stay clear of the fill. */
  readonly parts: readonly Point[][]
  /**
   * The pieces where another wall of the junction stands. The wall of the opening can cover them in
   * place of that wall, so they have to be drawn although the opening takes its own wall away. They
   * lie inside the drawn outline of the wall of the opening: outside it that wall covers nothing.
   */
  readonly heldByOthers: readonly Point[][]
}

/** The fill of a junction with the junction itself. */
interface Core extends JunctionOpeningInput {
  /** Index into the vertices of the graph. */
  readonly junction: number
}

/**
 * The ground of each opening that comes nearer to a junction than the farthest corner of its fill.
 * An opening of a wall that runs on through the junction is clear over the full depth of that wall.
 * A wall that ends there can hold an opening that starts inside the others, and they stay whole
 * (ADR-0331, decision 8).
 */
export function openingGroundAt(input: JunctionOpeningInput): OpeningGround[] {
  const core = { ...input, junction: junctionOf(input.graph, input.fill) }
  return core.fill.edgeIndexes.flatMap((edgeIndex) => {
    const openings = openingsReaching(core, edgeIndex)
    if (openings.length === 0) return []
    const others = runsOn(core, edgeIndex) ? [] : standingBodiesBeside(core, edgeIndex)
    const drawn = drawnParts(core, edgeIndex)
    return openings.map(({ gapIndex, body }) => ({
      edgeIndex,
      gapIndex,
      parts: subtractConvexPolygons(body, others),
      heldByOthers: others
        .flatMap((other) =>
          drawn.map((part) =>
            clipToHalfPlanes(other, [...insideHalfPlanes(body), ...insideHalfPlanes(part)]),
          ),
        )
        .filter((piece) => piece.length > 0),
    }))
  })
}

/**
 * The convex parts of the outline that an edge draws without its openings. The mitered ends of a
 * short wall can cross, so its outline can have two loops.
 */
function drawnParts({ footprints }: Core, edgeIndex: number): Point[][] {
  const { aPlus, aMinus, bPlus, bMinus } = footprints[edgeIndex] as WallFootprint
  return simpleLoops([aPlus, bPlus, bMinus, aMinus]).flatMap(convexParts)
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
function runsOn(core: Core, edgeIndex: number): boolean {
  const { graph, junction } = core
  const farPoint = (index: number): Point => {
    const { a, b } = graph.edges[index] as GraphEdge
    return graph.vertices[a === junction ? b : a] as Point
  }
  return standingEdges(core).some((index) =>
    pointOnSegment(
      graph.vertices[junction] as Point,
      farPoint(edgeIndex),
      farPoint(index),
      LENGTH_TOLERANCE_MM,
    ),
  )
}

/** The edges of the junction that are not buried in the other walls. */
function standingEdges({ fill, footprints }: Core): number[] {
  return fill.edgeIndexes.filter((index) => !isPointFootprint(footprints[index] as WallFootprint))
}

/** The bodies of the other standing walls of the junction, less their own openings. */
function standingBodiesBeside(core: Core, edgeIndex: number): Point[][] {
  return standingEdges(core)
    .filter((index) => index !== edgeIndex)
    .flatMap((index) => {
      const openings = clearSpans(core, index).map((span) => bodyOver(core, index, span))
      const notDrawn = [...openings, ...bodiesOverEndOf(core, index)]
      return subtractConvexPolygons(wholeBody(core, index), notDrawn)
    })
}

/**
 * The walls that hide the end of an edge. A wall that ends on the face of a thicker one draws
 * nothing inside it, also where that one has an opening.
 */
function bodiesOverEndOf(core: Core, edgeIndex: number): Point[][] {
  const { edgesOnFaces = [] } = core.fill
  if (!edgesOnFaces.includes(edgeIndex)) return []
  return standingEdges(core)
    .filter((index) => !edgesOnFaces.includes(index))
    .map((index) => wholeBody(core, index))
}

/** The rectangle of an edge over its full length. */
function wholeBody(core: Core, edgeIndex: number): Point[] {
  return bodyOver(core, edgeIndex, { from: 0, to: edgeAxis(core.graph, edgeIndex).length })
}

interface OpeningBody {
  readonly gapIndex: number
  /** A rectangle as deep as the wall is thick. */
  readonly body: Point[]
}

/**
 * The openings of an edge that come nearer to the junction than the farthest corner of the fill. An
 * opening on another edge of the same wall has no length here and is left out.
 */
function openingsReaching(core: Core, edgeIndex: number): OpeningBody[] {
  const { graph, fill, junction } = core
  const { length } = edgeAxis(graph, edgeIndex)
  const startsHere = (graph.edges[edgeIndex] as GraphEdge).a === junction
  const center = graph.vertices[junction] as Point
  const reach = Math.max(...fill.polygon.map((corner) => distance(center, corner)))
  return clearSpans(core, edgeIndex)
    .map((span, gapIndex) => ({ span, gapIndex }))
    .filter(({ span }) => span.to - span.from > WALL_FACE_DEGENERATE_LENGTH_MM)
    .filter(({ span }) => (startsHere ? span.from : length - span.to) < reach)
    .map(({ span, gapIndex }) => ({ gapIndex, body: bodyOver(core, edgeIndex, span) }))
}

/** The gaps of an edge in their order, each held inside the edge. */
function clearSpans({ graph, gapsByEdge }: Core, edgeIndex: number): WallFaceGap[] {
  const { length } = edgeAxis(graph, edgeIndex)
  const gaps = gapsByEdge[edgeIndex] as readonly WallFaceGap[]
  return gaps.flatMap((gap) => normalizedGaps(length, [gap]))
}

/** The rectangle that a wall covers over a span of its edge. */
function bodyOver(
  { graph, thicknessByEdge }: Core,
  edgeIndex: number,
  { from, to }: WallFaceGap,
): Point[] {
  const { start, along } = edgeAxis(graph, edgeIndex)
  const middle = shift(start, along, (from + to) / 2)
  const thickness = thicknessByEdge[edgeIndex] as number
  return openingFootprint(middle, along, leftPerp(along), to - from, thickness)
}

interface EdgeAxis {
  readonly start: Point
  readonly along: Point
  readonly length: number
}

function edgeAxis({ vertices, edges }: PlanarGraph, edgeIndex: number): EdgeAxis {
  const { a, b } = edges[edgeIndex] as GraphEdge
  const start = vertices[a] as Point
  const end = vertices[b] as Point
  return { start, along: unit(subtract(end, start)), length: distance(start, end) }
}
