import type { Bay } from '../model/bay'
import { bayTypeNamed } from './bay-type-named'

/**
 * The bay as another type. It keeps its place, its size, and its windows, and takes the angles of
 * the new type (ADR-0121).
 */
export function convertedToBayType(bay: Bay, typeId: string): Bay {
  const { id, defaults } = bayTypeNamed(typeId)
  const converted: Bay = { ...bay, type: id }
  delete converted.sideAngle
  delete converted.endSideAngle
  return defaults.sideAngle === undefined
    ? converted
    : { ...converted, sideAngle: defaults.sideAngle }
}
