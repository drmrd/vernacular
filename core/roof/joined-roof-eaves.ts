import { subtractConvexPolygons } from '../geometry/convex-subtract'
import type { Point } from '../model/types'
import type { PlacedRoofBody } from './placed-roof-bodies'
import type { RoofEaves } from './roof-eaves'
import { hiddenRegions } from './roof-hidden-regions'

/** The parts of the level surface at `height` above the body's elevation that lie inside any other body. */
export function hiddenRegionsAtLevel(
  placed: PlacedRoofBody,
  others: readonly PlacedRoofBody[],
  height: number,
): Point[][] {
  const surface = {
    plane: { base: placed.elevation + height, gradient: { x: 0, y: 0 } },
    order: placed.order,
  }
  return others.flatMap((other) => hiddenRegions(surface, other))
}

/**
 * The boxed eave of the body with the parts inside any other body removed, as described under
 * "Open questions", item 1, of docs/plans/2026-12-14-joined-roof-bodies.md.
 */
export function joinedRoofEaves(
  placed: PlacedRoofBody,
  others: readonly PlacedRoofBody[],
  eaves: RoofEaves,
): RoofEaves {
  const soffitRegions = new Map<number, Point[][]>()
  const regionsAt = (height: number): Point[][] => {
    const known = soffitRegions.get(height)
    if (known !== undefined) return known
    const regions = hiddenRegionsAtLevel(placed, others, height)
    soffitRegions.set(height, regions)
    return regions
  }
  return {
    ...eaves,
    soffits: eaves.soffits.flatMap((soffit) =>
      subtractConvexPolygons(soffit.corners, regionsAt(soffit.height)).map((corners) => ({
        ...soffit,
        corners,
      })),
    ),
  }
}
