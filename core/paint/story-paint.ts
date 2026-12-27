import { floorAboveOf, floorBelowOf } from '../model/floor-above'
import { surfaceKey } from '../model/paint'
import type { Floor, Project } from '../model/types'
import { storyExteriorRef } from './outdoor-face-surfaces'

export function storyExteriorKey(floorId: string): string {
  return surfaceKey(storyExteriorRef(floorId))
}

/**
 * The paint map with the cladding of the next story below `floor`, or of the next one above when
 * none is below, copied to `floor`. The same map when that story has no cladding.
 */
export function withCladdingOfNeighbor(
  paint: Project['paint'],
  floors: readonly Floor[],
  floor: Floor,
): Project['paint'] {
  const neighborId = floorBelowOf(floors, floor) ?? floorAboveOf(floors, floor)
  if (neighborId === undefined) return paint
  const cladding = paint?.[storyExteriorKey(neighborId)]
  return cladding === undefined ? paint : { ...paint, [storyExteriorKey(floor.id)]: cladding }
}
