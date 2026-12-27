import { junctionFans, type FanOptions } from './junction-fans'
import { fillsOf, type JunctionFill } from './junction-fill'
import { resolveWallEnds, type WallFootprint } from './wall-footprint'
import type { PlanarGraph } from './wall-graph'

/** How the walls of a floor meet: a footprint for each edge and the fills of the junctions. */
export interface WallJunctions {
  footprints: WallFootprint[]
  fills: JunctionFill[]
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
  const { footprints, endsAt } = resolveWallEnds(graph, thicknessByEdge, fans)
  return { footprints, fills: fillsOf(fans, endsAt) }
}
