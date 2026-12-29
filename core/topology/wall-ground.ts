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

/** The corners of each mitered piece of a network, with the edge that it belongs to. */
function wallPieces({ footprints }: WallNetwork): JunctionFill[] {
  return footprints.map(({ aPlus, aMinus, bPlus, bMinus }, edgeIndex) => ({
    polygon: [aPlus, aMinus, bPlus, bMinus],
    edgeIndexes: [edgeIndex],
  }))
}

/** The convex outline of each wall around its open stretches and those of the `parts` it has. */
function outlinesByWall(
  network: WallNetwork,
  parts: readonly JunctionFill[],
): ReadonlyMap<string, readonly Point[]> {
  const cornersOf = new Map(network.walls.map((wall) => [wall.id, openStretchCorners(wall)]))
  for (const { polygon, edgeIndexes } of parts) {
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
  return getOrCreate(groundsByNetwork, network, () =>
    outlinesByWall(network, [...wallPieces(network), ...network.fills]),
  )
}

const bodyOutlinesByNetwork = new WeakMap<WallNetwork, ReadonlyMap<string, readonly Point[]>>()

/**
 * The outline of each wall of a network without the fills at its junctions, by wall id. A fill has
 * corners of the other walls there, so where walls of different thickness meet, `wallGrounds` can
 * reach past the faces of the thinner one. This outline does not. It is empty for a wall that no
 * piece is drawn for. Built once for each network.
 */
export function wallBodyOutlines(network: WallNetwork): ReadonlyMap<string, readonly Point[]> {
  return getOrCreate(bodyOutlinesByNetwork, network, () =>
    outlinesByWall(network, wallPieces(network)),
  )
}
