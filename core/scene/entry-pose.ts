import { daylightSiteFor } from '../environment/daylight-site'
import type { OpeningConditions } from '../environment/opening-instant'
import { solarAnglesAt } from '../environment/solar-angles-at'
import { sunWorldDirection } from '../environment/sun-world-direction'
import type { Site } from '../model/site'
import type { Vector3 } from './vector3'
import type { PlanDirection } from './front-direction'

/** A side of the front, in plan: plan-left is the plan vector `(front.y, -front.x)`. */
export type Side = 'left' | 'right'

export type ShadedSideInput = {
  readonly site: Site | undefined
  readonly front: PlanDirection
  readonly light: OpeningConditions
}

/** Two side cosines closer than this count as a tie. */
const SIDE_COSINE_TIE_TOLERANCE = 1e-9

function planLeftSunCosine(sun: Vector3, front: PlanDirection): number {
  // Plan-left (front.y, -front.x) maps to world (front.y, 0, front.x).
  return sun.x * front.y + sun.z * front.x
}

/**
 * The side of the front whose face takes the lower cosine with the direction toward the sun
 * under the given light, so the side left in more shade. Plan-left when the sun is below the
 * horizon or the two cosines tie.
 */
export function shadedSide({ site, front, light }: ShadedSideInput): Side {
  const daylightSite = daylightSiteFor(site, front, light.observedAt.date)
  const angles = solarAnglesAt(daylightSite, light.observedAt)
  if (angles.altitude < 0) return 'left'
  const sun = sunWorldDirection(angles, daylightSite.northBearing)
  return 2 * planLeftSunCosine(sun, front) > SIDE_COSINE_TIE_TOLERANCE ? 'right' : 'left'
}
