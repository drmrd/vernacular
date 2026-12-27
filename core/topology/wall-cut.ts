import { convexParts } from '../geometry/convex-parts'
import { subtractConvexPolygons } from '../geometry/convex-subtract'
import { type WallFaceGap, wallFaceGeometry, type WallFaceStretch } from '../geometry/wall-face'
import type { Point } from '../model/types'
import { canonicalOuterLoop } from '../scene/winding'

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
}

/**
 * Cuts the walls of a floor. The pieces of the walls that meet at a junction can stop short of
 * each other and leave a core open between them. The junction fills close it, here as in the 3D
 * walls (ADR-0082), less the openings beside the junction.
 */
export function cutWalls(input: WallCutInput): WallCut {
  const { graph, thicknessByEdge, gapsByEdge } = input
  const { footprints, fills } = wallJunctions(graph, thicknessByEdge)
  const stretches = graph.edges.map((edge, index) =>
    wallFaceGeometry({
      ...edgeRun(graph, edge),
      corners: footprints[index] as WallFootprint,
      gaps: gapsOf(gapsByEdge, index),
    }),
  )
  const pieces = stretches.flat().flatMap(({ poche }) => simpleLoops([...poche]))
  const cores = fills.flatMap((fill) => clearOfOpenings({ ...input, footprints, fill }))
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

/**
 * The parts of a junction fill outside the openings beside the junction, with the pieces of other
 * walls that stand inside those openings.
 */
function clearOfOpenings(input: JunctionOpeningInput): Point[][] {
  const { polygon } = input.fill
  const grounds = openingGroundAt(input)
  if (grounds.length === 0) return [polygon]
  const clear = grounds.flatMap(({ parts }) => parts)
  const held = grounds.flatMap(({ heldByOthers }) => heldByOthers)
  return [...convexParts(polygon), ...held].flatMap((part) => subtractConvexPolygons(part, clear))
}
