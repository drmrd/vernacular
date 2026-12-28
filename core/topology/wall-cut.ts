import { convexParts } from '../geometry/convex-parts'
import { subtractConvexPolygons } from '../geometry/convex-subtract'
import { ringEdges } from '../geometry/ring-edges'
import { type WallFaceGap, wallFaceGeometry, type WallFaceStretch } from '../geometry/wall-face'
import type { Point } from '../model/types'
import { canonicalOuterLoop } from '../scene/winding'

import { type FaceLine, partWithoutMouths, type WallEnd } from './face-mouths'
import { junctionFans, type JunctionFans } from './junction-fans'
import { simpleLoops } from './junction-fill'
import { type JunctionOpeningInput, openingGroundAt, type WallCutInput } from './junction-openings'
import type { WallFootprint } from './wall-footprint'
import type { GraphEdge, PlanarGraph } from './wall-graph'
import { wallJunctions } from './wall-junctions'

/** What a horizontal cut through the walls of a floor shows. */
export interface WallCut {
  /** The stretches of each graph edge that its gaps leave standing, in the order of the graph. */
  readonly stretches: readonly WallFaceStretch[][]
  /**
   * The cut material of all walls and junctions, as rings that do not cross themselves. All of
   * them run counterclockwise, so one path with every ring fills whole where two of them overlap.
   */
  readonly solid: readonly Point[][]
  /**
   * For each edge of the graph, the face lines to stroke, in the order of its stretches, the plus
   * face first. A line stops at the two corners of a wall end that stands on it and goes on past
   * them (ADR-0331, decision 10).
   */
  readonly faceLines: readonly (readonly FaceLine[])[]
}

/**
 * Cuts the walls of a floor. The pieces of the walls that meet at a junction can stop short of
 * each other and leave a core open between them. The junction fills close it, here as in the 3D
 * walls (ADR-0082), less the openings beside the junction.
 */
export function cutWalls(input: WallCutInput): WallCut {
  const { graph, thicknessByEdge, gapsByEdge } = input
  const fans = junctionFans(graph)
  const { footprints, fills } = wallJunctions(graph, thicknessByEdge, { fans })
  const stretches = graph.edges.map((edge, index) =>
    wallFaceGeometry({
      ...edgeRun(graph, edge),
      corners: footprints[index] as WallFootprint,
      gaps: gapsOf(gapsByEdge, index),
    }),
  )
  const pieces = stretches.flat().flatMap(({ poche }) => simpleLoops([...poche]))
  const cores = fills.map((fill) => ({
    edgeIndexes: fill.edgeIndexes,
    ...clearOfOpenings({ ...input, footprints, fill }),
  }))
  return {
    stretches,
    solid: [
      ...pieces.map(canonicalOuterLoop),
      ...cores.flatMap(({ clear, held }) => [...clear, ...held]),
    ],
    faceLines: strokedFaceLines({ graph, thicknessByEdge, fans, footprints, stretches, cores }),
  }
}

/** What stays of a junction fill beside the openings. */
interface ClearedFill {
  /** The parts of the fill outside the openings. */
  readonly clear: readonly Point[][]
  /** The pieces of other walls that stand inside the openings. */
  readonly held: readonly Point[][]
}

/** The cut material of a junction, with the edges that meet there. */
interface JunctionCore extends ClearedFill {
  readonly edgeIndexes: readonly number[]
}

/** The cut material of a floor by edge and by junction. */
interface CutMaterial {
  readonly graph: PlanarGraph
  readonly thicknessByEdge: readonly number[]
  readonly fans: JunctionFans
  readonly footprints: readonly WallFootprint[]
  readonly stretches: readonly WallFaceStretch[][]
  readonly cores: readonly JunctionCore[]
}

/** The face lines of each edge, open where other cut material at its two junctions stands on them. */
function strokedFaceLines(cut: CutMaterial): FaceLine[][] {
  return cut.footprints.map(({ aPlus, aMinus, bPlus, bMinus }, edgeIndex) => {
    const sides = sidesBeside(cut, edgeIndex)
    return (cut.stretches[edgeIndex] as WallFaceStretch[]).flatMap(({ plusFace, minusFace }) => [
      ...partWithoutMouths([aPlus, bPlus], plusFace, sides),
      ...partWithoutMouths([aMinus, bMinus], minusFace, sides),
    ])
  })
}

/**
 * The sides of the thinner walls and of the fills that meet an edge at its junctions. A wall no
 * thinner than the edge is not looked at, so walls of one thickness cost one comparison each. The
 * pieces held in an opening are left out: they can be part of the wall of the edge itself.
 */
function sidesBeside(cut: CutMaterial, edgeIndex: number): WallEnd[] {
  const { graph, thicknessByEdge, fans, stretches, cores } = cut
  const { a, b } = graph.edges[edgeIndex] as GraphEdge
  const thickness = thicknessByEdge[edgeIndex] as number
  const thinnerNeighbors = [a, b]
    .flatMap((junction) => fans.get(junction) as readonly number[])
    .filter((other) => (thicknessByEdge[other] as number) < thickness)
  const rings = [
    ...thinnerNeighbors
      .flatMap((other) => stretches[other] as WallFaceStretch[])
      .map(({ poche }) => poche),
    ...cores
      .filter(({ edgeIndexes }) => edgeIndexes.includes(edgeIndex))
      .flatMap(({ clear }) => clear),
  ]
  return rings.flatMap(ringEdges).map(({ from, to }) => [from, to])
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

/** Cuts the openings beside a junction out of its fill. */
function clearOfOpenings(input: JunctionOpeningInput): ClearedFill {
  const { polygon } = input.fill
  const grounds = openingGroundAt(input)
  if (grounds.length === 0) return { clear: [polygon], held: [] }
  const openings = grounds.flatMap(({ parts }) => parts)
  const outside = (part: Point[]): Point[][] => subtractConvexPolygons(part, openings)
  return {
    clear: convexParts(polygon).flatMap(outside),
    held: grounds.flatMap(({ heldByOthers }) => heldByOthers).flatMap(outside),
  }
}
