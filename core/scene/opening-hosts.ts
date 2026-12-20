import { expandBays, type FacetWall } from '../bay/bay-expansion'
import type { Floor, Opening, Wall } from '../model/types'
import type { FloorPlanGeometry } from '../topology/floor-plan-geometry'
import { effectiveWallThickness } from './construction-profile'

export interface OpeningWithHost {
  opening: Opening
  hostWall: Wall | FacetWall
  thickness: number
}

/** The openings of a floor and then the windows of its bays, each with the wall that holds it. */
export function openingsWithHosts(floor: Floor, geometry: FloorPlanGeometry): OpeningWithHost[] {
  const { walls: facets, windows } = expandBays(floor)
  const wallsById = new Map([...floor.walls, ...facets].map((wall) => [wall.id, wall]))
  const thicknessByOpening = new Map(
    geometry.openingSpans.map((span) => {
      const edge = geometry.network.edges[span.edgeIndex]!
      return [span.openingId, geometry.network.thickness.get(edge.wallId)]
    }),
  )
  return [...floor.openings, ...windows].flatMap((opening) => {
    const hostWall = wallsById.get(opening.hostWallId)
    if (hostWall === undefined) return []
    const thickness = thicknessByOpening.get(opening.id) ?? effectiveWallThickness(hostWall)
    return [{ opening, hostWall, thickness }]
  })
}
