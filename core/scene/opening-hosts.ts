import { expandBays, type FacetWall } from '../bay/bay-expansion'
import type { Floor, Opening, Wall } from '../model/types'
import { deriveOpeningSpans, type FloorPlanGeometry } from '../topology/floor-plan-geometry'
import { effectiveWallThickness } from './construction-profile'

export interface OpeningWithHost {
  opening: Opening
  hostWall: Wall | FacetWall
  thickness: number
}

/**
 * The openings of a floor and then the windows of its bays, each with the wall that holds it. Each
 * is as deep as the wall that owns the stretch where it stands, which is the wall that is built.
 */
export function openingsWithHosts(floor: Floor, geometry: FloorPlanGeometry): OpeningWithHost[] {
  const { walls: facets, windows } = expandBays(floor)
  const wallsById = new Map([...floor.walls, ...facets].map((wall) => [wall.id, wall]))
  const { network, openingSpans } = geometry
  const spans = [...openingSpans, ...deriveOpeningSpans(network, windows)]
  const thicknessByOpening = new Map(
    spans.map(({ openingId, edgeIndex }) => {
      const edge = network.edges[edgeIndex]!
      return [openingId, network.thickness.get(edge.wallId)]
    }),
  )
  return [...floor.openings, ...windows].flatMap((opening) => {
    const hostWall = wallsById.get(opening.hostWallId)
    if (hostWall === undefined) return []
    const thickness = thicknessByOpening.get(opening.id) ?? effectiveWallThickness(hostWall)
    return [{ opening, hostWall, thickness }]
  })
}
