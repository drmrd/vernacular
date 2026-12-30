import { pointsCoincide } from '../geometry/tolerance'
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
import { type FanOptions, isSelfLoop, junctionFans, type JunctionFans } from './junction-fans'
import type { Spoke } from './junction-wedges'
import { withoutBackwardFaces } from './short-wall-pieces'
import {
  cornerEnds,
  type JunctionEnds,
  junctionEnds,
  type JunctionWalls,
  type WallEnd,
} from './thin-wall-ends'
import type { GraphEdge, PlanarGraph } from './wall-graph'

export { incidentEdgesWithoutLoops, vertexIncidence } from './junction-fans'
export { endReachesPastThinnerWall, turnsSlightly } from './junction-wedges'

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

/** Per-call lookups shared while resolving every junction fan. */
export interface FanContext extends FanGraph {
  halves: readonly number[]
  /** How far from a junction each edge can put a shared corner. */
  reaches: readonly number[]
}

/**
 * The plan-space footprint of every edge in a floor's wall graph, in the graph's
 * edge order. `thicknessByEdge[i]` is the thickness of the wall on edge `i`. Each
 * junction vertex is resolved as a fan of its incident edges, sharing one miter
 * point per wedge between angular neighbors so the walls tile the joint at any
 * incidence; a free end, a collinear continuation, and an over-limit acute wedge
 * fall back to each wall's own square face-offset point. At a sharp corner of two walls the
 * thicker one ends square and the thinner one on its near face. Where more walls meet, a thinner
 * one can end on the faces of the others and leave their corner whole (ADR-0331). An end
 * that is buried in the other walls at a junction draws nothing and cuts nothing (ADR-0320,
 * rule 9). With `options.fans`, each junction's order comes from the map; without it the fans
 * are computed here. No face of the result runs backward: a piece too short for its two ends is a
 * triangle or one point (ADR-0331, decision 5).
 */
export function wallFootprints(
  graph: PlanarGraph,
  thicknessByEdge: number[],
  options?: FanOptions,
): WallFootprint[] {
  const fans = options?.fans ?? junctionFans(graph)
  return withoutBackwardFaces(graph, resolveWallEnds(graph, thicknessByEdge, fans).footprints)
}

/** The footprint of every edge, with how the walls end at each junction where two or more stand. */
interface ResolvedWallEnds {
  footprints: WallFootprint[]
  endsAt: ReadonlyMap<number, JunctionEnds>
}

/** Resolves every junction once, for `wallFootprints` and for the fills of the junctions. */
export function resolveWallEnds(
  graph: PlanarGraph,
  thicknessByEdge: number[],
  fans: JunctionFans,
): ResolvedWallEnds {
  const result = graph.edges.map((edge, index) =>
    squareFootprint(graph, edge, thicknessByEdge[index] ?? 0),
  )
  const halves = graph.edges.map((_, index) => (thicknessByEdge[index] ?? 0) / 2)
  const reaches = halves.map((half) => half * MITER_LIMIT)
  const context: FanContext = { graph, fans, halves, reaches }
  const buriedAt = buriedWalls(context)
  const endsAt = new Map<number, JunctionEnds>()
  for (const junction of fans.keys()) {
    const standing = standingFan(context, junction, (edgeIndex) => buriedAt.has(edgeIndex))
    if (standing.length < 2) continue
    const ends = junctionEnds(wallsAt(context, junction, standing))
    endsAt.set(junction, ends)
    for (const end of [...ends.corner, ...ends.onFaces]) assignEnd(result, end)
  }
  for (const [edgeIndex, junction] of buriedAt) {
    result[edgeIndex] = pointFootprint(graph.vertices[junction] as Point)
  }
  return { footprints: result, endsAt }
}

/**
 * True when the four corners are one point: the edge is buried, runs from a junction to itself, or is
 * a short piece that draws nothing. Only `endFootprints` of `wallJunctions` tells a buried edge from
 * a short piece.
 */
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

/** The pieces of a junction as spokes, counterclockwise as the members are. */
function wallsAt(
  context: FanContext,
  vertexIndex: number,
  members: readonly FanMember[],
): JunctionWalls {
  const vertex = context.graph.vertices[vertexIndex] as Point
  return { vertex, fan: buildSpokes(context, vertexIndex, members) }
}

/**
 * Each buried edge with the junction where it is buried. The other walls must hold its end both in
 * the corner that counts it as one more wall and in the corner that they make without it, because
 * the second one is drawn and can leave ground open that the first one covers.
 */
function buriedWalls(context: FanContext): Map<number, number> {
  const buriedIn = (endsOf: (others: JunctionWalls) => JunctionEnds): Map<number, number> =>
    buriedEdges({
      ...context,
      bodiesAt: (junction, edgeIndexes) => {
        const members = edgeIndexes.map((edgeIndex) => ({ edgeIndex, end: junction }))
        return bodiesOf(endsOf(wallsAt(context, junction, members)))
      },
    })
  const drawn = buriedIn(junctionEnds)
  const counted = buriedIn((others) => ({
    corner: cornerEnds(others, others.fan.length + 1),
    onFaces: [],
    faceFills: [],
  }))
  return new Map([...counted].filter(([edgeIndex]) => drawn.has(edgeIndex)))
}

/**
 * The rings that the pieces at a junction cover: the core between their near corners, what lies
 * between a face and the ends on it, and each piece from its near corners to a square far end.
 */
function bodiesOf({ corner, onFaces, faceFills }: JunctionEnds): Point[][] {
  const pieces = [...corner, ...onFaces].map(({ spoke, ccwCorner, cwCorner }) => {
    const side = leftPerp(spoke.out)
    const farCorners = [-spoke.half, spoke.half].map((offset) => shift(spoke.far, side, offset))
    return [ccwCorner, cwCorner, ...farCorners]
  })
  const core = corner.flatMap(({ ccwCorner }, index) => [
    ccwCorner,
    (corner[(index + 1) % corner.length] as WallEnd).cwCorner,
  ])
  return [core, ...faceFills, ...pieces]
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
      reach: context.reaches[edgeIndex] as number,
      normal: leftNormal(a, b),
      endsFree: isFreeEnd(context, farVertex),
    }
  })
}

/** Write both corners of a wall's end to its footprint. */
function assignEnd(result: WallFootprint[], { spoke, ccwCorner, cwCorner }: WallEnd): void {
  const side = leftPerp(spoke.out)
  assignCorner(result, spoke, { sideDir: side, point: ccwCorner })
  assignCorner(result, spoke, { sideDir: negate(side), point: cwCorner })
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
