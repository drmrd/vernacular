/** Shared by the entry pose tests: the side table of the daylight specification. */
import type { Site } from '../model/site'
import type { OpeningConditions } from '../environment/opening-instant'
import { daylightSiteFor } from '../environment/daylight-site'
import { solarPosition } from '../environment/solar-position'
import { sunWorldDirection } from '../environment/sun-world-direction'
import { DEFAULT_CLOUD_COVER } from '../environment/sky-model'
import type { PlanDirection } from './front-direction'
import type { Bounds3, Vector3 } from './vector3'
import type { CameraPose, CameraViewport } from './camera-framing'
import type { Side } from './entry-pose'

export const COSINE_DIGITS = 4
export const MORNING = 630
export const TEN_O_CLOCK = 600
export const TWO_O_CLOCK = 840
export const SYDNEY_MORNING = 682

export const SOUTH: PlanDirection = { x: 0, y: -1 }
export const NORTH: PlanDirection = { x: 0, y: 1 }
export const EAST: PlanDirection = { x: 1, y: 0 }
export const WEST: PlanDirection = { x: -1, y: 0 }

export const NORTH_UP: Site = { northBearing: 0 }
export const SYDNEY: Site = {
  latLong: { latitude: -33.87, longitude: 151.21 },
  timezone: 'Australia/Sydney',
  northBearing: 0,
}

export function lightAt(date: string, minutesSinceMidnight: number): OpeningConditions {
  return { observedAt: { date, minutesSinceMidnight }, cloudCover: DEFAULT_CLOUD_COVER }
}

/** The direction toward the sun that the light on screen uses. */
export function sunToward(site: Site | undefined, front: PlanDirection, light: OpeningConditions) {
  const { date } = light.observedAt
  const daylight = daylightSiteFor(site, front, date)
  const angles = solarPosition({
    latitude: daylight.latLong.latitude,
    longitude: daylight.latLong.longitude,
    observedAt: light.observedAt,
    utcOffsetMinutes: daylight.utcOffsetMinutes,
  })
  return sunWorldDirection(angles, daylight.northBearing)
}

/** The sun's cosine on the face of the plan-left side of the front: plan (y, -x) is world (y, 0, x). */
export function planLeftCosine(
  site: Site | undefined,
  front: PlanDirection,
  light: OpeningConditions,
) {
  const sun: Vector3 = sunToward(site, front, light)
  return sun.x * front.y + sun.z * front.x
}

export interface SideCase {
  readonly name: string
  readonly site: Site | undefined
  readonly front: PlanDirection
  readonly light: OpeningConditions
  readonly side: Side
  readonly planLeftCosine: number
}

export const march = (minutes: number) => lightAt('2026-03-20', minutes)

export const tableRows: readonly SideCase[] = [
  {
    name: 'no site, front south, 10:30',
    site: undefined,
    front: SOUTH,
    light: march(MORNING),
    side: 'left',
    planLeftCosine: -0.3827,
  },
  {
    name: 'no site, front east, 10:30',
    site: undefined,
    front: EAST,
    light: march(MORNING),
    side: 'left',
    planLeftCosine: -0.3827,
  },
  {
    name: 'north up, front east, 10:00',
    site: NORTH_UP,
    front: EAST,
    light: march(TEN_O_CLOCK),
    side: 'right',
    planLeftCosine: 0.5577,
  },
  {
    name: 'north up, front west, 14:00',
    site: NORTH_UP,
    front: WEST,
    light: march(TWO_O_CLOCK),
    side: 'left',
    planLeftCosine: -0.5568,
  },
  {
    name: 'north up, front north, 10:30',
    site: NORTH_UP,
    front: NORTH,
    light: march(MORNING),
    side: 'right',
    planLeftCosine: 0.3827,
  },
  {
    name: 'Sydney, front north, 11:22',
    site: SYDNEY,
    front: NORTH,
    light: march(SYDNEY_MORNING),
    side: 'right',
    planLeftCosine: 0.4255,
  },
]

const HALF_TURN_DEGREES = 180
const DEGREES = Math.PI / HALF_TURN_DEGREES
const TURN_DEGREES = 30
const LOOK_DOWN_DEGREES = 20
const FIELD_OF_VIEW_DEGREES = 50
const ASPECT_WIDTH = 16
const ASPECT_HEIGHT = 9
export const TURN_TOWARD_SIDE = TURN_DEGREES * DEGREES
export const LOOK_DOWN = LOOK_DOWN_DEGREES * DEGREES
const VERTICAL_FIELD_OF_VIEW = FIELD_OF_VIEW_DEGREES * DEGREES
const WIDE_ASPECT = ASPECT_WIDTH / ASPECT_HEIGHT

export const VIEWPORT: CameraViewport = {
  aspect: WIDE_ASPECT,
  fovRadians: VERTICAL_FIELD_OF_VIEW,
}

const WIDTH = 10000
const HEIGHT = 3000
const DEPTH = 8000

/** A house 10 m wide, 3 m tall, and 8 m deep, with plan y running to -z. */
export const HOUSE_BOUNDS: Bounds3 = {
  min: { x: 0, y: 0, z: -DEPTH },
  max: { x: WIDTH, y: HEIGHT, z: 0 },
}

export const HOUSE_CENTER: Vector3 = { x: WIDTH / 2, y: HEIGHT / 2, z: -DEPTH / 2 }

export const HOUSE_DIAGONAL = Math.hypot(
  HOUSE_BOUNDS.max.x - HOUSE_BOUNDS.min.x,
  HOUSE_BOUNDS.max.y - HOUSE_BOUNDS.min.y,
  HOUSE_BOUNDS.max.z - HOUSE_BOUNDS.min.z,
)

/** The plan direction of a front as a world direction on the ground. */
export function worldFront(front: PlanDirection): Vector3 {
  return { x: front.x, y: 0, z: -front.y }
}

/** The world direction of a side of the front: plan-left (front.y, -front.x) is world (front.y, 0, front.x). */
export function worldSide(front: PlanDirection, side: Side): Vector3 {
  const sign = side === 'left' ? 1 : -1
  return { x: sign * front.y, y: 0, z: sign * front.x }
}

/** The unit vector from the target to the camera that the pose rule gives. */
export function expectedViewDirection(front: PlanDirection, side: Side): Vector3 {
  const ahead = worldFront(front)
  const abeam = worldSide(front, side)
  const h = {
    x: Math.cos(TURN_TOWARD_SIDE) * ahead.x + Math.sin(TURN_TOWARD_SIDE) * abeam.x,
    z: Math.cos(TURN_TOWARD_SIDE) * ahead.z + Math.sin(TURN_TOWARD_SIDE) * abeam.z,
  }
  return { x: Math.cos(LOOK_DOWN) * h.x, y: Math.sin(LOOK_DOWN), z: Math.cos(LOOK_DOWN) * h.z }
}

export function boundsCorners({ min, max }: Bounds3): Vector3[] {
  const corners: Vector3[] = []
  for (const x of [min.x, max.x])
    for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) corners.push({ x, y, z })
  return corners
}

export function difference(a: Vector3, b: Vector3): Vector3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }
}

export function dot(a: Vector3, b: Vector3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z
}

function cross(a: Vector3, b: Vector3): Vector3 {
  return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x }
}

function unit(v: Vector3): Vector3 {
  const length = Math.hypot(v.x, v.y, v.z)
  return { x: v.x / length, y: v.y / length, z: v.z / length }
}

/** Whether `point` lies between the near and far planes and inside the side planes of the
 *  frustum of a camera at `pose` looking at its target with world +Y up. */
export function isInsideFrustum(pose: CameraPose, viewport: CameraViewport, point: Vector3) {
  const forward = unit(difference(pose.target, pose.position))
  const right = unit(cross(forward, { x: 0, y: 1, z: 0 }))
  const up = cross(right, forward)
  const offset = difference(point, pose.position)
  const depth = dot(offset, forward)
  const halfHeight = depth * Math.tan(viewport.fovRadians / 2)
  const halfWidth = halfHeight * viewport.aspect
  return (
    depth >= pose.near &&
    depth <= pose.far &&
    Math.abs(dot(offset, up)) <= halfHeight &&
    Math.abs(dot(offset, right)) <= halfWidth
  )
}
