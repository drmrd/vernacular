import { type BayExpansion, expandBays } from '../bay/bay-expansion'
import type { BayFloor } from '../bay/bay-placement'
import type { Wall } from '../model/types'
import { getOrCreate } from './get-or-create'
import {
  deriveWallNetwork,
  type NetworkWall,
  networkWallOf,
  type PlanGeometryRegistries,
  type WallNetwork,
  wallNetworkBuildCount,
} from './wall-network'

export { wallNetworkBuildCount }

const withoutRegistries: object = {}

const networksBySource = new WeakMap<object, WeakMap<object, WallNetwork>>()

/** The network kept for `source`, which the model never changes in place, and a registries object. */
function keptNetwork(
  source: object,
  registries: PlanGeometryRegistries | undefined,
  wallsOf: () => readonly NetworkWall[],
): WallNetwork {
  const networksByRegistries = getOrCreate(networksBySource, source, () => new WeakMap())
  return getOrCreate(networksByRegistries, registries ?? withoutRegistries, () =>
    deriveWallNetwork(wallsOf(), registries),
  )
}

/**
 * The wall network of a wall list, built once for each wall list and registries object. The memo
 * key is the identity of the wall list.
 */
export function wallNetworkFor(
  walls: readonly Wall[],
  registries?: PlanGeometryRegistries,
): WallNetwork {
  return keptNetwork(walls, registries, () => walls.map(networkWallOf))
}

function networkWallsWithBays(walls: readonly Wall[], expansion: BayExpansion): NetworkWall[] {
  const drawn = walls.map((wall) => {
    const openStretches = expansion.openStretches.get(wall.id)
    const networkWall = networkWallOf(wall)
    return openStretches === undefined ? networkWall : { ...networkWall, openStretches }
  })
  const facets = expansion.walls.map((facet) => ({
    ...networkWallOf(facet),
    hostWallId: facet.hostWallId,
  }))
  return [...drawn, ...facets]
}

/**
 * The wall network of a floor with the facets of its bays, built once for each expansion of its
 * bays. A floor that draws no bay has the network of its wall list.
 */
export function floorNetworkFor(floor: BayFloor, registries?: PlanGeometryRegistries): WallNetwork {
  const expansion = expandBays(floor)
  return expansion.walls.length === 0
    ? wallNetworkFor(floor.walls, registries)
    : keptNetwork(expansion, registries, () => networkWallsWithBays(floor.walls, expansion))
}
