import { resolvePeriod } from '../architecture-era/resolve-period'
import { distance } from '../geometry/point'
import { rightAngleRegionOutline } from '../geometry/right-angle-region'
import { JOIN_DISTANCE_MM } from '../geometry/tolerance'
import type { Porch } from '../model/porch'
import type { Floor, Point, Project } from '../model/types'
import { houseOutlines, standsInsideTheHouse } from './porch-house-overlap'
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

/** Whether the outline has the drawn corners, each moved by no more than a join. */
export function isWithinAJoin(drawn: readonly Point[], outline: readonly Point[]): boolean {
  return (
    outline.length === drawn.length &&
    drawn.every((corner) => outline.some((other) => distance(corner, other) <= JOIN_DISTANCE_MM))
  )
}

/**
 * The corners of the part of the drawn outline that lies outside the house, or undefined when that
 * part is not one right-angled outline. Corners that the cut moves by no more than a join stay as
 * they were drawn.
 */
function cornersOutsideTheHouse(
  project: Project,
  floor: Floor,
  drawn: readonly Point[],
): readonly Point[] | undefined {
  const region = rightAngleRegionOutline([drawn], houseOutlines(project, floor), JOIN_DISTANCE_MM)
  if ('fault' in region) return undefined
  return isWithinAJoin(drawn, region.outline) ? drawn : region.outline
}

/**
 * The porch that a drawn outline places on a floor, with the floor's effective period, or the
 * reason none fits. The house is cut out of the outline at the outer faces of its walls, and the
 * porch holds nothing of the drawn corners that the cut takes away. The corners are any convex loop;
 * the caller decides how they were drawn.
 */
export function porchPlacement(
  project: Project,
  floorId: string,
  corners: readonly Point[],
): PorchPlacement {
  const floor = project.floors.find((candidate) => candidate.id === floorId)
  if (floor === undefined) return { refusal: 'no-floor' }
  const outside = cornersOutsideTheHouse(project, floor, corners)
  const porch = builtPorch(project, floor, outside ?? corners)
  if (porch === undefined) return { refusal: 'no-porch-fits' }
  if (outside === undefined && standsInsideTheHouse(project, floorId, porch)) {
    return { refusal: 'inside-the-house' }
  }
  const accepted = acceptedPorch(porch)
  return accepted === undefined ? { refusal: 'no-porch-fits' } : { porch: accepted }
}
