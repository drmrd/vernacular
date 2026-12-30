import type { FinishRegion } from '../../model/finish-regions'

/** The ids of the finish regions, and each id that a finish names a region by. */
export function regionIdsInUse(
  regions: readonly FinishRegion[],
  paintedRegionIds: readonly string[],
): Set<string | undefined> {
  return new Set([...regions.map(({ id }) => id), ...paintedRegionIds])
}
