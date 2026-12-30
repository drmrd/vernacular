import { convexHull } from '../geometry/convex-hull'
import { leftPerp, shift } from '../geometry/vector'
import { pointAlong, tangentAlong } from '../geometry/wall-path'
import type { Point } from '../model/types'
import { getOrCreate } from './get-or-create'
import type { JunctionFill } from './junction-fill'
import type { NetworkEdge, NetworkWall, WallNetwork } from './wall-network'

/** The square corners of a wall at both ends of each of its open stretches. */
function openStretchCorners({ path, thickness, openStretches = [] }: NetworkWall): Point[] {
  const across = leftPerp(tangentAlong(path, 0))
  return openStretches
    .flatMap(({ from, to }) => [pointAlong(path, from), pointAlong(path, to)])
    .flatMap((end) => [shift(end, across, thickness / 2), shift(end, across, -thickness / 2)])
}

/** The corners of each piece and of each fill of a network, with the edges that it belongs to. */
function builtParts({ footprints, fills }: WallNetwork): JunctionFill[] {
  const pieces = footprints.map(({ aPlus, aMinus, bPlus, bMinus }, edgeIndex) => ({
    polygon: [aPlus, aMinus, bPlus, bMinus],
    edgeIndexes: [edgeIndex],
  }))
  return [...pieces, ...fills]
}

function buildWallGrounds(network: WallNetwork): ReadonlyMap<string, readonly Point[]> {
  const cornersOf = new Map(network.walls.map((wall) => [wall.id, openStretchCorners(wall)]))
  for (const { polygon, edgeIndexes } of builtParts(network)) {
    for (const edgeIndex of edgeIndexes) {
      const { wallId, covers } = network.edges[edgeIndex] as NetworkEdge
      for (const id of [wallId, ...covers]) (cornersOf.get(id) as Point[]).push(...polygon)
    }
  }
  return new Map([...cornersOf].map(([wallId, corners]) => [wallId, convexHull(corners)]))
}

const groundsByNetwork = new WeakMap<WallNetwork, ReadonlyMap<string, readonly Point[]>>()

/**
 * The ground that each wall of a network is built on, by wall id: the convex, counterclockwise
 * outline of its mitered pieces, of the fills at its junctions, and of its open stretches, where a
 * band of the wall can stand over a bay. A fill counts for all the walls that meet there, because
 * the roof over any of them cuts it. The ground is empty for a wall that nothing is built for,
 * such as a wall of no length at a corner or a stub buried in a straight wall. Built once for each
 * network.
 */
export function wallGrounds(network: WallNetwork): ReadonlyMap<string, readonly Point[]> {
  return getOrCreate(groundsByNetwork, network, () => buildWallGrounds(network))
}
