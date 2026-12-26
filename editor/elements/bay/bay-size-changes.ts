import type { Bay, BayChanges } from '../../../core'

/** Every size of a bay as a change, so that a value which the bay no longer stores is removed. */
export function sizeChanges(bay: Bay): BayChanges {
  const { width, depth, sideAngle, endSideAngle, endDepth } = bay
  return {
    width,
    depth,
    sideAngle: sideAngle ?? null,
    endSideAngle: endSideAngle ?? null,
    endDepth: endDepth ?? null,
  }
}
