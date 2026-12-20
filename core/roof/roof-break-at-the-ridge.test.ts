import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { deriveRoofGeometry } from '../index'
import type { Roof, RoofEdgeKind } from '../model/roof'
import type { Point } from '../model/types'
import { createRoof } from './create-roof'
import { numbersIn } from './numbers-in-test-support'
import { roofFootprint } from './roof-body'
import { planArea } from './roof-samples-test-support'

const FLOOR = { defaultCeilingHeight: 2438 }
const PLATE_HEIGHT_MM = 3000
const HALF_TURN_DEGREES = 180
const RUNS = 300
const SEED = 20261219
const AREA_RELATIVE_TOLERANCE = 1e-6
const UPPER_PITCH_ABOVE_THE_RIDGE = 0.25

interface TurnedRectangle {
  /** The corner the outline starts from, which the turn is about. */
  from: Point
  width: number
  length: number
  degrees: number
  pitch: number
  /** The kinds of the four edges: the first and third are the sides of the given width. */
  kinds: RoofEdgeKind[]
  pitchAbove: number
}

const GAMBREL_KINDS: RoofEdgeKind[] = ['gable', 'eave', 'gable', 'eave']
const MANSARD_KINDS: RoofEdgeKind[] = ['eave', 'eave', 'eave', 'eave']

/**
 * A rectangle turned about its first corner, with one break at exactly the height of the ridge, the
 * pitch times half the width above the plate, so the planes below the break meet in one line there.
 */
function roofWithBreakAtTheRidge(rectangle: TurnedRectangle): Roof {
  const { from, width, length, degrees, pitch, kinds, pitchAbove } = rectangle
  const radians = (degrees * Math.PI) / HALF_TURN_DEGREES
  const [cos, sin] = [Math.cos(radians), Math.sin(radians)]
  const corners = [
    [0, 0],
    [width, 0],
    [width, length],
    [0, length],
  ] as const
  return createRoof({
    id: 'break-at-the-ridge',
    edges: corners.map(([x, y], index) => ({
      id: `side-${index}`,
      start: { x: from.x + x * cos - y * sin, y: from.y + x * sin + y * cos },
      kind: kinds[index] ?? 'eave',
    })),
    pitch,
    overhang: 0,
    rakeOverhang: 0,
    plateHeight: PLATE_HEIGHT_MM,
    profile: { breaks: [{ height: (pitch * width) / 2, pitchAbove }] },
  })
}

/** Whether the point lies inside the convex polygon, wound counterclockwise, or on its boundary. */
function liesInside(point: Point, polygon: readonly Point[]): boolean {
  return polygon.every((start, index) => {
    const end = polygon[(index + 1) % polygon.length] ?? start
    const run = { x: end.x - start.x, y: end.y - start.y }
    const across = run.x * (point.y - start.y) - run.y * (point.x - start.x)
    return across >= -LENGTH_TOLERANCE_MM * Math.hypot(run.x, run.y)
  })
}

function expectCleanGeometry(roof: Roof): void {
  const geometry = deriveRoofGeometry(roof, FLOOR)
  const footprint = roofFootprint(roof)
  const covered = geometry.faces.reduce((sum, { corners }) => sum + planArea(corners), 0)

  expect(numbersIn(geometry).filter((number) => !Number.isFinite(number))).toStrictEqual([])
  expect(
    geometry.faces
      .flatMap(({ corners }) => corners)
      .filter((corner) => !liesInside(corner, footprint)),
  ).toStrictEqual([])
  expect(Math.abs(covered - planArea(footprint))).toBeLessThanOrEqual(
    planArea(footprint) * AREA_RELATIVE_TOLERANCE,
  )
}

/** A gambrel 2 m wide and 9 m long, turned a half right angle: its two lower planes are 500 mm high at the ridge. */
const NARROW_GAMBREL: TurnedRectangle = {
  from: { x: 0, y: 0 },
  width: 2000,
  length: 9000,
  degrees: 45,
  pitch: 0.5,
  kinds: GAMBREL_KINDS,
  pitchAbove: 0,
}

/** A gambrel 5.6 m wide and 12.6 m long, turned 12.5 degrees about a corner off the origin. */
const OFFSET_GAMBREL: TurnedRectangle = {
  from: { x: 2500, y: -1500 },
  width: 5600,
  length: 12600,
  degrees: 12.5,
  pitch: 0.5,
  kinds: GAMBREL_KINDS,
  pitchAbove: 0,
}

describe('a turned roof with its break at exactly the height of the ridge', () => {
  it('keeps every number of a narrow gambrel with a deck finite', () => {
    expectCleanGeometry(roofWithBreakAtTheRidge(NARROW_GAMBREL))
  })

  it('keeps every number of a narrow gambrel with a gentle slope above the break finite', () => {
    expectCleanGeometry(
      roofWithBreakAtTheRidge({ ...NARROW_GAMBREL, pitchAbove: UPPER_PITCH_ABOVE_THE_RIDGE }),
    )
  })

  it('keeps every corner of a gambrel with a deck inside its footprint, with no corner at the origin', () => {
    expectCleanGeometry(roofWithBreakAtTheRidge(OFFSET_GAMBREL))
  })
})

const turnedRectangleArbitrary = (pitchAbove: number): fc.Arbitrary<TurnedRectangle> =>
  fc
    .record({
      from: fc.record({
        x: fc.integer({ min: -5000, max: 5000 }),
        y: fc.integer({ min: -5000, max: 5000 }),
      }),
      width: fc.integer({ min: 20, max: 120 }).map((hundreds) => hundreds * 100),
      length: fc.integer({ min: 1, max: 60 }).map((hundreds) => hundreds * 100),
      degrees: fc.constantFrom(90, 180, 270, 45, 30, 37, 12.5, 61.2),
      pitch: fc.constantFrom(0.5, 1, 2),
      kinds: fc.constantFrom(GAMBREL_KINDS, MANSARD_KINDS),
      pitchAbove: fc.constant(pitchAbove),
    })
    .map((rectangle) => ({ ...rectangle, length: rectangle.width + rectangle.length }))

describe('turned rectangles with the break at the pitch times half the width', () => {
  it.each([
    ['a deck', 0],
    ['a pitch above of 0.25', UPPER_PITCH_ABOVE_THE_RIDGE],
  ])('give finite corners and faces that add up to the footprint with %s', (_name, pitchAbove) => {
    fc.assert(
      fc.property(turnedRectangleArbitrary(pitchAbove), (rectangle) => {
        expectCleanGeometry(roofWithBreakAtTheRidge(rectangle))
      }),
      { numRuns: RUNS, seed: SEED },
    )
  })
})
