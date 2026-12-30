import type { Point } from '../model/types'
import { interiorPoint } from './interior-point'
import { regionsArea, subtractFootprints, type PlanRegion } from './region-difference'

/**
 * The parts of the outline outside every ring; the outline with the rings as its holes, unchanged,
 * where the rings lie apart inside it. The rings may overlap each other, pass the outline, or hold
 * it whole, which leaves several parts or none.
 *
 * Where the rings lie apart, the outline and the rings keep the winding they came with, so
 * `regionsArea` would add a counterclockwise ring instead of taking it away. Measure the area on
 * the result of `subtractFootprints`, which orients both.
 */
export function regionsOutsideRings(
  outline: readonly Point[],
  rings: readonly (readonly Point[])[],
): readonly PlanRegion[] {
  const regions = subtractFootprints({ outline, holes: [] }, rings)
  // A ring that meets another ring or the outline leaves no hole of its own.
  const ringsLieApart = regions.length === 1 && regions[0]?.holes.length === rings.length
  return ringsLieApart ? [{ outline, holes: rings }] : regions
}

/** The first piece of the largest area, so two equal pieces give the same answer each time. */
function largestRegion(regions: readonly PlanRegion[]): PlanRegion | undefined {
  return regions.reduce<PlanRegion | undefined>(
    (largest, region) =>
      largest === undefined || regionsArea([region]) > regionsArea([largest]) ? region : largest,
    undefined,
  )
}

/** A point inside the largest of the regions. Undefined where no region has an interior. */
export function largestRegionInteriorPoint(regions: readonly PlanRegion[]): Point | undefined {
  const largest = largestRegion(regions)
  return largest && interiorPoint(largest.outline, largest.holes)
}
