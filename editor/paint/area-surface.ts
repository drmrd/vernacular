import { isOnCeiling, type FinishRegion, type FinishRegionPart } from '../../core'

/** The surfaces of a room that an area can have a part on. */
export type AreaSurface = 'walls' | 'ceiling'

export function isPartOn(part: FinishRegionPart, surface: AreaSurface): boolean {
  return isOnCeiling(part) === (surface === 'ceiling')
}

/** Whether an area has a part on a surface. One that wraps from a wall onto the ceiling is on both. */
export function isAreaOn({ parts }: FinishRegion, surface: AreaSurface): boolean {
  return parts.some((part) => isPartOn(part, surface))
}
