import { describe, it, expect } from 'vitest'
import type { Site } from '../model/site'
import type { OpeningConditions } from '../environment/opening-instant'
import { daylightSiteFor } from '../environment/daylight-site'
import { solarPosition } from '../environment/solar-position'
import { sunWorldDirection } from '../environment/sun-world-direction'
import { DEFAULT_CLOUD_COVER } from '../environment/sky-model'
import type { PlanDirection } from './front-direction'
import type { Vector3 } from './vector3'
import { shadedSide, type Side } from './entry-pose'

const COSINE_DIGITS = 4
const MORNING = 630
const TEN_O_CLOCK = 600
const TWO_O_CLOCK = 840
const SYDNEY_MORNING = 682

const SOUTH: PlanDirection = { x: 0, y: -1 }
const NORTH: PlanDirection = { x: 0, y: 1 }
const EAST: PlanDirection = { x: 1, y: 0 }
const WEST: PlanDirection = { x: -1, y: 0 }

const NORTH_UP: Site = { northBearing: 0 }
const SYDNEY: Site = {
  latLong: { latitude: -33.87, longitude: 151.21 },
  timezone: 'Australia/Sydney',
  northBearing: 0,
}

function lightAt(date: string, minutesSinceMidnight: number): OpeningConditions {
  return { observedAt: { date, minutesSinceMidnight }, cloudCover: DEFAULT_CLOUD_COVER }
}

/** The direction toward the sun that the light on screen uses. */
function sunToward(site: Site | undefined, front: PlanDirection, light: OpeningConditions) {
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
function planLeftCosine(site: Site | undefined, front: PlanDirection, light: OpeningConditions) {
  const sun: Vector3 = sunToward(site, front, light)
  return sun.x * front.y + sun.z * front.x
}

interface SideCase {
  readonly name: string
  readonly site: Site | undefined
  readonly front: PlanDirection
  readonly light: OpeningConditions
  readonly side: Side
  readonly planLeftCosine: number
}

const march = (minutes: number) => lightAt('2026-03-20', minutes)

const tableRows: readonly SideCase[] = [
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

describe('shadedSide', () => {
  it.each(tableRows)(
    'chooses the side of the front that the opening light leaves in more shade: $name',
    ({ site, front, light, side, planLeftCosine: expectedCosine }) => {
      expect(planLeftCosine(site, front, light)).toBeCloseTo(expectedCosine, COSINE_DIGITS)

      expect(shadedSide({ site, front, light })).toBe(side)
    },
  )

  it.each([
    { name: 'front south', front: SOUTH },
    { name: 'front north', front: NORTH },
  ])('chooses plan-left when the sun is below the horizon: $name', ({ front }) => {
    const midnight = lightAt('2026-06-21', 0)

    expect(sunToward(NORTH_UP, front, midnight).y).toBeLessThan(0)
    expect(shadedSide({ site: NORTH_UP, front, light: midnight })).toBe('left')
  })

  it('chooses plan-left when both sides take the same sun, within 1e-9', () => {
    const light = march(MORNING)
    const sun = sunToward(NORTH_UP, SOUTH, light)
    const alongTheSun: PlanDirection = { x: sun.x, y: -sun.z }

    expect(Math.abs(planLeftCosine(NORTH_UP, alongTheSun, light))).toBeLessThan(1e-9)
    expect(shadedSide({ site: NORTH_UP, front: alongTheSun, light })).toBe('left')
  })
})
