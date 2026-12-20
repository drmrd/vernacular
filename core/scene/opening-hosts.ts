import { expandBays, type FacetWall } from '../bay/bay-expansion'
import type { Floor, Opening, Wall } from '../model/types'
import { deriveOpeningSpans, type FloorPlanGeometry } from '../topology/floor-plan-geometry'
import type { WallNetwork } from '../topology/wall-network'
import { effectiveWallThickness } from './construction-profile'

export interface OpeningWithHost {
  opening: Opening
  hostWall: Wall | FacetWall
  thickness: number
}

/** The thickness of the wall that owns the stretch where each opening stands, by opening id. */
function ownerThicknesses(
  network: WallNetwork,
  spans: FloorPlanGeometry['openingSpans'],
): Map<string, number | undefined> {
  return new Map(
    spans.map((span) => {
      const edge = network.edges[span.edgeIndex]!
      return [span.openingId, network.thickness.get(edge.wallId)]
    }),
  )
}

/**
 * The thickness of a wall that a window of a bay stands in. A stretch that an earlier facet owns
 * gives the thickness of that facet. A stretch that a drawn wall owns gives the thicker of the
 * drawn wall and the facet, so a thin wall along a side leaves the window as deep as its facet.
 */
function windowThicknesses(
  network: WallNetwork,
  windows: readonly Opening[],
  wallsById: ReadonlyMap<string, Wall | FacetWall>,
): Map<string, number> {
  const spans = deriveOpeningSpans(network, windows)
  const ownerThickness = ownerThicknesses(network, spans)
  const facetIds = new Set(
    network.walls.filter((wall) => wall.hostWallId !== undefined).map((wall) => wall.id),
  )
  const hostIds = new Map(windows.map((window) => [window.id, window.hostWallId]))
  return new Map(
    spans.flatMap(({ openingId, edgeIndex }) => {
      const owned = ownerThickness.get(openingId)
      const hostWall = wallsById.get(hostIds.get(openingId) ?? '')
      if (owned === undefined || hostWall === undefined) return []
      const ownerIsFacet = facetIds.has(network.edges[edgeIndex]!.wallId)
      return [[openingId, ownerIsFacet ? owned : Math.max(owned, effectiveWallThickness(hostWall))]]
    }),
  )
}

/** The openings of a floor and then the windows of its bays, each with the wall that holds it. */
export function openingsWithHosts(floor: Floor, geometry: FloorPlanGeometry): OpeningWithHost[] {
  const { walls: facets, windows } = expandBays(floor)
  const wallsById = new Map([...floor.walls, ...facets].map((wall) => [wall.id, wall]))
  const thicknessByOpening = new Map([
    ...ownerThicknesses(geometry.network, geometry.openingSpans),
    ...windowThicknesses(geometry.network, windows, wallsById),
  ])
  return [...floor.openings, ...windows].flatMap((opening) => {
    const hostWall = wallsById.get(opening.hostWallId)
    if (hostWall === undefined) return []
    const thickness = thicknessByOpening.get(opening.id) ?? effectiveWallThickness(hostWall)
    return [{ opening, hostWall, thickness }]
  })
}
