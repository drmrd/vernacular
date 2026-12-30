import { convexHull } from '../geometry/convex-hull'
import { leftPerp, shift } from '../geometry/vector'
import { pointAlong, tangentAlong } from '../geometry/wall-path'
import type { Point } from '../model/types'
import { getOrCreate } from './get-or-create'
import type { NetworkEdge, NetworkWall, WallNetwork } from './wall-network'

/** A polygon in plan, with the walls whose outlines go around it. */
interface OutlinePart {
  readonly polygon: readonly Point[]
  readonly wallIds: readonly string[]
}

/** The square corners of a wall at both ends of each of its open stretches. */
function openStretchCorners({ path, thickness, openStretches = [] }: NetworkWall): Point[] {
  const across = leftPerp(tangentAlong(path, 0))
  return openStretches
    .flatMap(({ from, to }) => [pointAlong(path, from), pointAlong(path, to)])
    .flatMap((end) => [shift(end, across, thickness / 2), shift(end, across, -thickness / 2)])
}

/** The wall that an edge is drawn for, and the walls under it there. */
function wallsAlong({ wallId, covers }: NetworkEdge): string[] {
  return [wallId, ...covers]
}

/** The corners of each mitered piece of a network, for the walls that `wallIdsOf` names. */
function wallPieces(
  { footprints, edges }: WallNetwork,
  wallIdsOf: (edge: NetworkEdge) => readonly string[],
): OutlinePart[] {
  return footprints.map(({ aPlus, aMinus, bPlus, bMinus }, edgeIndex) => ({
    polygon: [aPlus, aMinus, bPlus, bMinus],
    wallIds: wallIdsOf(edges[edgeIndex] as NetworkEdge),
  }))
}

/** The fills at the junctions of a network, each for all the walls that meet there. */
function junctionParts({ fills, edges }: WallNetwork): OutlinePart[] {
  return fills.map(({ polygon, edgeIndexes }) => ({
    polygon,
    wallIds: edgeIndexes.flatMap((edgeIndex) => wallsAlong(edges[edgeIndex] as NetworkEdge)),
  }))
}

/** The convex outline of each wall around its open stretches and those of the `parts` it has. */
function outlinesByWall(
  network: WallNetwork,
  parts: readonly OutlinePart[],
): ReadonlyMap<string, readonly Point[]> {
  const cornersOf = new Map(network.walls.map((wall) => [wall.id, openStretchCorners(wall)]))
  for (const { polygon, wallIds } of parts) {
    for (const wallId of wallIds) (cornersOf.get(wallId) as Point[]).push(...polygon)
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
    outlinesByWall(network, [...wallPieces(network, wallsAlong), ...junctionParts(network)]),
  )
}

const bodyOutlinesByNetwork = new WeakMap<WallNetwork, ReadonlyMap<string, readonly Point[]>>()

/**
 * The outline of each wall of a network without the fills at its junctions, by wall id. A fill has
 * corners of the other walls there, so where walls of different thickness meet, `wallGrounds` can
 * reach past the faces of the thinner one. A piece where walls lie on each other has the thickness of
 * the wall that it is drawn for, so it counts for that wall alone, and a wall under another has no
 * outline of its own there. So no outline reaches past the faces of its wall. It is empty for a wall
 * that no piece is drawn for. Built once for each network.
 */
export function wallBodyOutlines(network: WallNetwork): ReadonlyMap<string, readonly Point[]> {
  return getOrCreate(bodyOutlinesByNetwork, network, () =>
    outlinesByWall(
      network,
      wallPieces(network, ({ wallId }) => [wallId]),
    ),
  )
}
