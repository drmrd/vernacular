import { resolvePeriod } from '../architecture-era/resolve-period'
import type { Porch } from '../model/porch'
import type { Floor, Point, Project } from '../model/types'
import { standsInsideTheHouse } from './porch-house-overlap'
import { acceptedPorch } from './porch-rules'
import { startingPorch } from './starting-porch'

export type PorchPlacementRefusal = 'no-floor' | 'no-porch-fits' | 'inside-the-house'

export type PorchPlacement = { readonly porch: Porch } | { readonly refusal: PorchPlacementRefusal }

function builtPorch(project: Project, floor: Floor, corners: readonly Point[]): Porch | undefined {
  try {
    return startingPorch({
      id: globalThis.crypto.randomUUID(),
      corners,
      walls: floor.walls,
      period: resolvePeriod(project, floor.id),
    })
  } catch {
    return undefined
  }
}

/**
 * The porch that a drawn outline places on a floor, with the floor's effective period, or the
 * reason none fits. The corners are any convex loop; the caller decides how they were drawn.
 */
export function porchPlacement(
  project: Project,
  floorId: string,
  corners: readonly Point[],
): PorchPlacement {
  const floor = project.floors.find((candidate) => candidate.id === floorId)
  if (floor === undefined) return { refusal: 'no-floor' }
  const porch = builtPorch(project, floor, corners)
  if (porch === undefined) return { refusal: 'no-porch-fits' }
  if (standsInsideTheHouse(project, floorId, porch)) return { refusal: 'inside-the-house' }
  const accepted = acceptedPorch(porch)
  return accepted === undefined ? { refusal: 'no-porch-fits' } : { porch: accepted }
}
