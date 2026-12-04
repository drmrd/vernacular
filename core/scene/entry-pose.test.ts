import { describe, it, expect } from 'vitest'
import type { PlanDirection } from './front-direction'
import { DEFAULT_CAMERA_POSE, cameraDepthRange, cameraFitDistance } from './camera-framing'
import { entryPose, shadedSide, type Side } from './entry-pose'
import {
  COSINE_DIGITS,
  EAST,
  HOUSE_BOUNDS,
  HOUSE_CENTER,
  HOUSE_DIAGONAL,
  MORNING,
  NORTH,
  NORTH_UP,
  SOUTH,
  VIEWPORT,
  WEST,
  boundsCorners,
  difference,
  expectedViewDirection,
  isInsideFrustum,
  lightAt,
  march,
  planLeftCosine,
  sunToward,
  tableRows,
} from './entry-pose-test-support'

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

const DIRECTION_PRECISION = 9
const SLANTED_FRONT: PlanDirection = { x: 0.6, y: -0.8 }
const SIDES: readonly Side[] = ['left', 'right']

const frontCases = [
  { name: 'south', front: SOUTH },
  { name: 'north', front: NORTH },
  { name: 'east', front: EAST },
  { name: 'west', front: WEST },
  { name: 'slanted', front: SLANTED_FRONT },
].flatMap((frontCase) => SIDES.map((side) => ({ ...frontCase, side })))

describe('entryPose', () => {
  it.each(frontCases)(
    'stands in front of the house, 30 degrees toward the given side and 20 degrees above, at the fit distance: $name front, $side',
    ({ front, side }) => {
      const pose = entryPose(HOUSE_BOUNDS, front, side, VIEWPORT)
      const offset = difference(pose.position, pose.target)
      const distance = Math.hypot(offset.x, offset.y, offset.z)
      const expected = expectedViewDirection(front, side)

      expect(pose.target).toEqual(HOUSE_CENTER)
      expect(distance).toBeCloseTo(cameraFitDistance(HOUSE_DIAGONAL, VIEWPORT), DIRECTION_PRECISION)
      expect(offset.x / distance).toBeCloseTo(expected.x, DIRECTION_PRECISION)
      expect(offset.y / distance).toBeCloseTo(expected.y, DIRECTION_PRECISION)
      expect(offset.z / distance).toBeCloseTo(expected.z, DIRECTION_PRECISION)
      expect({ near: pose.near, far: pose.far }).toEqual(cameraDepthRange(HOUSE_DIAGONAL))
      for (const corner of boundsCorners(HOUSE_BOUNDS)) {
        expect(isInsideFrustum(pose, VIEWPORT, corner)).toBe(true)
      }
    },
  )

  it.each([
    { name: 'no bounds', bounds: null },
    {
      name: 'zero-size bounds',
      bounds: { min: { x: 1, y: 2, z: 3 }, max: { x: 1, y: 2, z: 3 } },
    },
  ])('falls back to the default pose for $name', ({ bounds }) => {
    expect(entryPose(bounds, SOUTH, 'left', VIEWPORT)).toEqual(DEFAULT_CAMERA_POSE)
  })
})
