import { convexHull } from '../geometry/convex-hull'
import { polygonArea, polygonPerimeter } from '../geometry/polygon'
import { LENGTH_TOLERANCE_MM, pointsCoincide } from '../geometry/tolerance'
import { joinedInPairs } from '../roof/joined-in-pairs'
import type { RoofFascia, RoofSoffit } from '../roof/roof-eaves'

/** One fascia for two along one eave that meet end to end. */
function joinedFascia(first: RoofFascia, second: RoofFascia): RoofFascia | undefined {
  if (first.edgeId !== second.edgeId) return undefined
  if (pointsCoincide(first.to, second.from)) return { ...first, to: second.to }
  return pointsCoincide(second.to, first.from) ? { ...first, from: second.from } : undefined
}

/**
 * One soffit for two that fill a convex outline together, under the eave of the larger one. The
 * corner of one body can end inside the straight eave of another, so the two may be of two eaves.
 * Two soffits never overlap, so they fill the hull of their corners when their areas add up to it.
 */
function joinedSoffit(first: RoofSoffit, second: RoofSoffit): RoofSoffit | undefined {
  const corners = convexHull([...first.corners, ...second.corners])
  const [firstArea, secondArea] = [polygonArea(first.corners), polygonArea(second.corners)]
  const uncovered = polygonArea(corners) - firstArea - secondArea
  if (uncovered > LENGTH_TOLERANCE_MM * polygonPerimeter(corners)) return undefined
  return { ...(firstArea < secondArea ? second : first), corners }
}

/** The fascias of the bodies of one porch, with one board along each straight eave. */
export function porchFascias(fascias: readonly RoofFascia[]): RoofFascia[] {
  return joinedInPairs(fascias, joinedFascia)
}

/** The soffits of the bodies of one porch, all at one height, with one board along each straight eave. */
export function porchSoffits(soffits: readonly RoofSoffit[]): RoofSoffit[] {
  return joinedInPairs(soffits, joinedSoffit)
}
