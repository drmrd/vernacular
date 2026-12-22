import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import type { Porch } from '../model/porch'
import type { Point } from '../model/types'
import { planToWorld, worldToPlan } from '../scene/plan-to-world'
import type { SceneAim } from '../scene/scene-aim'
import type { Vector3 } from '../scene/vector3'
import { flightAimFromScene, FLOAT_MIN_DISTANCE_MM } from './flight-aim-from-scene'
import { candidateFlight, flightCandidate, type FlightCandidate } from './flight-candidate'
import type { PorchContext } from './porch-levels'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from './porch-samples-test-support'

const GRADE_MM = SAMPLE_PORCH_CONTEXT.gradeElevation
const DECK_TOP_MM = -450
const DECK_MIDDLE: Point = { x: 3000, y: 1200 }
const PIXEL_RADIUS = 12
const PIXEL_SPREAD = 0.001
const POSITION_SLACK_MM = 5
const SLACK_DIGITS = 1
const EYE_HEIGHT_MM = 1500
const EYE_CLEARANCE_MM = 10000
const FLOOR_ELEVATION_MM = 3000
const BELOW_THE_GRADE_MM = 500
const ELEVATED_GRADE_MM = 1500
const ELEVATED_CONTEXT: PorchContext = {
  floor: { ...SAMPLE_PORCH_CONTEXT.floor, elevation: FLOOR_ELEVATION_MM },
  gradeElevation: ELEVATED_GRADE_MM,
}
const PROPERTY_RUNS = 100
const PROPERTY_SEED = 20261222

interface Ray {
  readonly origin: Vector3
  readonly through: Vector3
}

function lengthBetween(from: Vector3, to: Vector3): number {
  return Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z)
}

/** The aim of a pointer ray from the origin through a point, with or without a hit there. */
function sceneAim({ origin, through }: Ray, hits: boolean): SceneAim {
  const distance = lengthBetween(origin, through)
  const direction = {
    x: (through.x - origin.x) / distance,
    y: (through.y - origin.y) / distance,
    z: (through.z - origin.z) / distance,
  }
  const base = { origin, direction, pixelSpread: PIXEL_SPREAD }
  return hits ? { ...base, hit: { point: through, distance } } : base
}

function aimFor(
  aim: SceneAim,
  context: PorchContext = SAMPLE_PORCH_CONTEXT,
  porch = samplePorch(),
) {
  return flightAimFromScene(aim, { porch, context, pixelRadius: PIXEL_RADIUS })
}

function expectPlanPoint(actual: Point, expected: Point): void {
  expect(actual.x).toBeCloseTo(expected.x, SLACK_DIGITS)
  expect(actual.y).toBeCloseTo(expected.y, SLACK_DIGITS)
}

function eyeAt(point: Point, height = EYE_HEIGHT_MM): Vector3 {
  return planToWorld(point, height)
}

describe('the aim a pointer ray in the 3D pane gives a new flight of porch steps', () => {
  it('is the plan point of a hit on the ground, with no lift', () => {
    const ground = { x: 7000, y: 500 }
    const ray = { origin: eyeAt({ x: 4000, y: -9000 }), through: planToWorld(ground, GRADE_MM) }

    const aim = aimFor(sceneAim(ray, true))

    expectPlanPoint(aim.point, ground)
    expect(aim.lift).toBeCloseTo(0, SLACK_DIGITS)
  })

  it('is the plan point of a hit above the ground, with the height above the grade as its lift', () => {
    const wallFace = { x: 3000, y: 2400 }
    const wallHeight = 1500
    const ray = { origin: eyeAt({ x: 3000, y: -9000 }), through: planToWorld(wallFace, wallHeight) }

    const aim = aimFor(sceneAim(ray, true))

    expectPlanPoint(aim.point, wallFace)
    expect(aim.lift).toBeCloseTo(wallHeight - GRADE_MM, SLACK_DIGITS)
  })

  it('floats at the distance of the middle of the deck when the ray hits nothing', () => {
    const eye = planToWorld({ x: DECK_MIDDLE.x, y: -EYE_CLEARANCE_MM }, DECK_TOP_MM)
    const north = planToWorld({ x: DECK_MIDDLE.x, y: 1 - EYE_CLEARANCE_MM }, DECK_TOP_MM)

    const aim = aimFor(sceneAim({ origin: eye, through: north }, false))

    expect(Math.abs(aim.point.x - DECK_MIDDLE.x)).toBeLessThanOrEqual(POSITION_SLACK_MM)
    expect(Math.abs(aim.point.y - DECK_MIDDLE.y)).toBeLessThanOrEqual(POSITION_SLACK_MM)
    expect(Math.abs(aim.lift - (DECK_TOP_MM - GRADE_MM))).toBeLessThanOrEqual(POSITION_SLACK_MM)
  })

  it('floats at least the minimum distance in front of an eye that is near the deck', () => {
    const nearTheDeck = { x: DECK_MIDDLE.x, y: 700 }
    const eye = planToWorld(nearTheDeck, DECK_TOP_MM)
    const north = planToWorld({ x: nearTheDeck.x, y: nearTheDeck.y + 1 }, DECK_TOP_MM)

    const aim = aimFor(sceneAim({ origin: eye, through: north }, false))

    expect(aim.point.x).toBeCloseTo(nearTheDeck.x, SLACK_DIGITS)
    expect(aim.point.y).toBeCloseTo(nearTheDeck.y + FLOAT_MIN_DISTANCE_MM, SLACK_DIGITS)
  })

  it('moves a floating anchor that would sink below the grade back to where the ray meets it', () => {
    const meetsTheGrade = { x: 3000, y: -4000 }
    const ray = {
      origin: eyeAt({ x: 3000, y: -EYE_CLEARANCE_MM }),
      through: planToWorld(meetsTheGrade, GRADE_MM),
    }

    const aim = aimFor(sceneAim(ray, false))

    expectPlanPoint(aim.point, meetsTheGrade)
    expect(aim.lift).toBeCloseTo(0, SLACK_DIGITS)
  })

  it('treats a hit below the grade as the point where the ray meets the grade', () => {
    const sunkenHit = planToWorld({ x: 4000, y: 100 }, -1500)
    const ray = { origin: eyeAt({ x: 4000, y: -6000 }), through: sunkenHit }

    const aim = aimFor(sceneAim(ray, true))

    expectPlanPoint(aim.point, { x: 4000, y: -510 })
    expect(aim.lift).toBeCloseTo(0, SLACK_DIGITS)
  })

  it('floats straight down to the grade for an eye below the grade looking level', () => {
    const eye = eyeAt({ x: 3000, y: -EYE_CLEARANCE_MM }, GRADE_MM - BELOW_THE_GRADE_MM)
    const ahead = eyeAt({ x: 3000, y: 1 - EYE_CLEARANCE_MM }, GRADE_MM - BELOW_THE_GRADE_MM)

    const aim = aimFor(sceneAim({ origin: eye, through: ahead }, false))

    expect(Number.isFinite(aim.point.x)).toBe(true)
    expect(Number.isFinite(aim.point.y)).toBe(true)
    expect(Number.isFinite(aim.snapRadiusMm)).toBe(true)
    expect(aim.lift).toBeCloseTo(0, SLACK_DIGITS)
  })

  it('puts a hit below the grade for an eye below the grade at the plan point of the hit', () => {
    const lowerHit = { x: 4000, y: 100 }
    const ray = {
      origin: eyeAt({ x: 4000, y: -6000 }, GRADE_MM - BELOW_THE_GRADE_MM),
      through: planToWorld(lowerHit, GRADE_MM - 2 * BELOW_THE_GRADE_MM),
    }

    const aim = aimFor(sceneAim(ray, true))

    expectPlanPoint(aim.point, lowerHit)
    expect(Number.isFinite(aim.snapRadiusMm)).toBe(true)
    expect(aim.lift).toBeCloseTo(0, SLACK_DIGITS)
  })

  it('drops a hit below the grade straight down for an eye exactly at the grade', () => {
    const lowerHit = { x: 4000, y: 100 }
    const ray = {
      origin: eyeAt({ x: 4000, y: -6000 }, GRADE_MM),
      through: planToWorld(lowerHit, GRADE_MM - BELOW_THE_GRADE_MM),
    }

    const aim = aimFor(sceneAim(ray, true))

    expectPlanPoint(aim.point, lowerHit)
    expect(aim.lift).toBeCloseTo(0, SLACK_DIGITS)
  })

  it('has a snap radius of the pixel radius at the distance from the eye to the hit', () => {
    const ground = planToWorld({ x: 7000, y: 500 }, GRADE_MM)
    const near = { origin: eyeAt({ x: 4000, y: -3000 }), through: ground }
    const far = {
      origin: {
        x: ground.x + 2 * (near.origin.x - ground.x),
        y: ground.y + 2 * (near.origin.y - ground.y),
        z: ground.z + 2 * (near.origin.z - ground.z),
      },
      through: ground,
    }

    const nearAim = aimFor(sceneAim(near, true))
    const farAim = aimFor(sceneAim(far, true))

    expect(nearAim.snapRadiusMm).toBeCloseTo(
      PIXEL_RADIUS * PIXEL_SPREAD * lengthBetween(near.origin, ground),
      SLACK_DIGITS,
    )
    expect(farAim.snapRadiusMm).toBeCloseTo(2 * nearAim.snapRadiusMm, SLACK_DIGITS)
  })

  it('has a snap radius at the float distance when the ray hits nothing', () => {
    const eye = planToWorld({ x: DECK_MIDDLE.x, y: -EYE_CLEARANCE_MM }, DECK_TOP_MM)
    const north = planToWorld({ x: DECK_MIDDLE.x, y: 1 - EYE_CLEARANCE_MM }, DECK_TOP_MM)

    const aim = aimFor(sceneAim({ origin: eye, through: north }, false))

    const floatDistance = EYE_CLEARANCE_MM + DECK_MIDDLE.y
    expect(aim.snapRadiusMm).toBeCloseTo(PIXEL_RADIUS * PIXEL_SPREAD * floatDistance, SLACK_DIGITS)
  })

  it.each([
    ['on the grade', ELEVATED_GRADE_MM, 0],
    ['above the grade', ELEVATED_GRADE_MM + 800, 800],
    ['at the level of the floor', FLOOR_ELEVATION_MM, FLOOR_ELEVATION_MM - ELEVATED_GRADE_MM],
  ])('measures the lift of a hit %s from the grade of a raised floor', (_name, height, lift) => {
    const wall = { x: 3000, y: 2400 }
    const ray = {
      origin: eyeAt({ x: 3000, y: -9000 }, FLOOR_ELEVATION_MM),
      through: planToWorld(wall, height),
    }

    const aim = aimFor(sceneAim(ray, true), ELEVATED_CONTEXT)

    expectPlanPoint(aim.point, wall)
    expect(aim.lift).toBeCloseTo(lift, SLACK_DIGITS)
  })
})

const THOUSANDTH = 1000

/**
 * What a candidate draws, with the random id of a snapped flight left out and every number
 * rounded to a thousandth of a millimeter, so arithmetic noise in the aim does not show.
 */
function drawnBy(candidate: FlightCandidate | undefined): unknown {
  if (candidate === undefined) return undefined
  const { derived, span, lift } = candidateFlight(candidate)
  const drawn = { kind: candidate.kind, derived: { ...derived, stepsId: '' }, span, lift }
  return JSON.parse(
    JSON.stringify(drawn, (_key, value: unknown) =>
      typeof value === 'number' ? Math.round(value * THOUSANDTH) / THOUSANDTH : value,
    ),
  )
}

const porchSize = { width: 6000, depth: 2400 }
const aroundThePorch = fc.record({
  x: fc.integer({ min: -4000, max: porchSize.width + 4000 }),
  y: fc.integer({ min: -4000, max: porchSize.depth + 4000 }),
})
const eyeOffset = fc.record({
  x: fc.integer({ min: -3000, max: 3000 }),
  y: fc.integer({ min: -12000, max: -3000 }),
  height: fc.integer({ min: 1200, max: 2500 }),
})

describe('the candidate of the aim of a ground hit', () => {
  it('is the candidate of a plan aim at the same point with the same snap radius', () => {
    const porch: Porch = samplePorch({ steps: [] })
    fc.assert(
      fc.property(aroundThePorch, eyeOffset, (ground, offset) => {
        const through = planToWorld(ground, GRADE_MM)
        const origin = eyeAt({ x: ground.x + offset.x, y: ground.y + offset.y }, offset.height)

        const aim = aimFor(sceneAim({ origin, through }, true), SAMPLE_PORCH_CONTEXT, porch)

        expect(worldToPlan(through)).toEqual(ground)
        const planAim = { point: ground, snapRadiusMm: aim.snapRadiusMm, lift: 0 }
        expect(drawnBy(flightCandidate(porch, aim, SAMPLE_PORCH_CONTEXT))).toEqual(
          drawnBy(flightCandidate(porch, planAim, SAMPLE_PORCH_CONTEXT)),
        )
      }),
      { numRuns: PROPERTY_RUNS, seed: PROPERTY_SEED },
    )
  })
})
