import type { Roof } from '../model/roof'
import type { Floor, Project } from '../model/types'
import { porchRoof } from '../porch/porch-roof'
import { acceptedPorch } from '../porch/porch-rules'
import { roofBody, type RoofBody } from './roof-body'
import { acceptedRoof } from './roof-rules'

/** A roof body with the world height of its host floor. */
export interface PlacedRoofBody {
  body: RoofBody
  /** World height of the host floor's finished floor, in millimeters. */
  elevation: number
  floorId: string
  /** The body's place in the pass. Where two bodies share a surface, the lower order keeps it. */
  order: number
}

function porchRoofsOf(floor: Floor): Roof[] {
  return (floor.porches ?? []).flatMap((porch) => {
    const accepted = acceptedPorch(porch)
    const roof = accepted === undefined ? undefined : porchRoof(accepted)
    return roof === undefined ? [] : [roof]
  })
}

/**
 * Every roof body of the project in pass order: in the order of the floor list, then the roofs of a floor, then its
 * porches. A roof or porch that the rules reject is skipped, and a clockwise roof is wound first.
 */
export function placedRoofBodies(project: Pick<Project, 'floors'>): PlacedRoofBody[] {
  const placed: PlacedRoofBody[] = []
  for (const floor of project.floors) {
    for (const candidate of [...(floor.roofs ?? []), ...porchRoofsOf(floor)]) {
      const roof = acceptedRoof(candidate)
      if (roof === undefined) continue
      placed.push({
        body: roofBody(roof, floor),
        elevation: floor.elevation,
        floorId: floor.id,
        order: placed.length,
      })
    }
  }
  return placed
}
