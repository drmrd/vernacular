import { junctionFans, type FanOptions } from './junction-fans'
import { fillsOf, type JunctionFill } from './junction-fill'
import { withoutBackwardFaces } from './short-wall-pieces'
import { resolveWallEnds, type WallFootprint } from './wall-footprint'
import type { PlanarGraph } from './wall-graph'

/** How the walls of a floor meet: a footprint for each edge and the fills of the junctions. */
export interface WallJunctions {
  /** The footprints as they are drawn, with no face that runs backward. */
  footprints: WallFootprint[]
  fills: JunctionFill[]
  /**
   * The footprints as the junctions alone leave them. Only here does a footprint of one point always
   * mean a buried edge: in `footprints` it can also be a short piece that draws nothing. What meets
   * the end of a piece, as the band over a bay does, reads its corners here too, because cutting a
   * short piece back moves them.
   */
  endFootprints: WallFootprint[]
}

/**
 * The footprints and the junction fills of a wall graph, with each junction resolved once.
 * `thicknessByEdge[i]` is the thickness of the wall on edge `i`. With `options.fans`, each
 * junction's order comes from the map; without it the fans are computed here.
 */
export function wallJunctions(
  graph: PlanarGraph,
  thicknessByEdge: number[],
  options?: FanOptions,
): WallJunctions {
  const fans = options?.fans ?? junctionFans(graph)
  const { footprints: endFootprints, endsAt } = resolveWallEnds(graph, thicknessByEdge, fans)
  return {
    footprints: withoutBackwardFaces(graph, endFootprints),
    fills: fillsOf(fans, endsAt),
    endFootprints,
  }
}
