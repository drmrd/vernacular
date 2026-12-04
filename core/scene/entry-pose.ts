import { toRadians } from '../environment/angle-units'
import { daylightSiteFor } from '../environment/daylight-site'
import type { OpeningConditions } from '../environment/opening-instant'
import { solarAnglesAt } from '../environment/solar-angles-at'
import { sunWorldDirection } from '../environment/sun-world-direction'
import type { Site } from '../model/site'
import type { Bounds3, Vector3 } from './vector3'
import type { PlanDirection } from './front-direction'
import {
  cameraFitDistance,
  poseFromOffset,
  type CameraPose,
  type CameraViewport,
} from './camera-framing'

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
  const planLeft = worldPlanLeft(front)
  return sun.x * planLeft.x + sun.z * planLeft.z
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

/** How far the entry view turns from straight on toward the chosen side, in degrees. */
const ENTRY_TURN_DEGREES = 30
/** How far above the horizontal the entry view stands, looking down, in degrees. */
const ENTRY_ELEVATION_DEGREES = 20
const ENTRY_TURN_RADIANS = toRadians(ENTRY_TURN_DEGREES)
const ENTRY_ELEVATION_RADIANS = toRadians(ENTRY_ELEVATION_DEGREES)

/** The unit vector in the ground plane from the target straight out of the house front. */
function worldAhead(front: PlanDirection): Vector3 {
  return { x: front.x, y: 0, z: -front.y }
}

/** The unit vector in the ground plane toward plan-left of the front, `(front.y, -front.x)` in plan. */
function worldPlanLeft(front: PlanDirection): Vector3 {
  return { x: front.y, y: 0, z: front.x }
}

/** The unit vector from the target toward the camera of the entry view. */
function entryDirection(front: PlanDirection, side: Side): Vector3 {
  const sideSign = side === 'left' ? 1 : -1
  const aheadShare = Math.cos(ENTRY_TURN_RADIANS)
  const sideShare = Math.sin(ENTRY_TURN_RADIANS) * sideSign
  const groundShare = Math.cos(ENTRY_ELEVATION_RADIANS)
  const ahead = worldAhead(front)
  const planLeft = worldPlanLeft(front)
  return {
    x: groundShare * (aheadShare * ahead.x + sideShare * planLeft.x),
    y: Math.sin(ENTRY_ELEVATION_RADIANS),
    z: groundShare * (aheadShare * ahead.z + sideShare * planLeft.z),
  }
}

/**
 * The pose that stands in front of the house, turned `ENTRY_TURN_DEGREES` toward `side` and
 * `ENTRY_ELEVATION_DEGREES` above the horizontal, at the distance that fits the bounds. Null or
 * zero-size bounds give the default pose.
 */
// eslint-disable-next-line max-params -- the bounds, the front, the side, and the viewport are the inputs the entry view is defined by
export function entryPose(
  bounds: Bounds3 | null,
  front: PlanDirection,
  side: Side,
  viewport: CameraViewport,
): CameraPose {
  const direction = entryDirection(front, side)
  return poseFromOffset(bounds, (diagonal) => {
    const distance = cameraFitDistance(diagonal, viewport)
    return { x: distance * direction.x, y: distance * direction.y, z: distance * direction.z }
  })
}
