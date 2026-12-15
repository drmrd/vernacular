import { subtractConvexPolygon } from '../geometry/convex-subtract'
import type { Point } from '../model/types'
import type { PlacedRoofBody } from './placed-roof-bodies'
import type { RoofEaves, RoofSoffit } from './roof-eaves'
import { hiddenRegions } from './roof-hidden-regions'

/** The pieces of one soffit left after the parts inside any other body are removed. */
function visibleSoffitPieces(
  placed: PlacedRoofBody,
  soffit: RoofSoffit,
  others: readonly PlacedRoofBody[],
): RoofSoffit[] {
  const surface = {
    plane: { base: placed.elevation + soffit.height, gradient: { x: 0, y: 0 } },
    order: placed.order,
  }
  const regions = others.flatMap((other) => hiddenRegions(surface, other))
  const pieces = regions.reduce<Point[][]>(
    (remaining, region) => remaining.flatMap((piece) => subtractConvexPolygon(piece, region)),
    [soffit.corners],
  )
  return pieces.map((corners) => ({ ...soffit, corners }))
}

/** The boxed eave of the body with the parts inside any other body removed (open question 1). */
export function joinedRoofEaves(
  placed: PlacedRoofBody,
  others: readonly PlacedRoofBody[],
  eaves: RoofEaves,
): RoofEaves {
  return {
    ...eaves,
    soffits: eaves.soffits.flatMap((soffit) => visibleSoffitPieces(placed, soffit, others)),
  }
}
