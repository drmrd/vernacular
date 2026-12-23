import { describe, expect, it } from 'vitest'
import { NO_GUTTER_PARTS } from '../index'
import { deriveJoinedRoofGeometry } from './joined-roof-geometry'
import { oneStory, placedOf } from './joined-roof-samples-test-support'
import {
  edgeIdsOf,
  expectLining,
  expectTroughFloor,
  geometryOf,
  gutteredGableRoof,
  gutteredHipRoof,
  NO_PARTS,
  withoutGutter,
  type ExpectedLining,
  type ExpectedTroughFloor,
} from './roof-gutter-samples-test-support'

const HIP_ID = 'gutter-hip'
const EAVE_LINE_MM = 2800
const TROUGH_FLOOR_MM = 2675
const BACK_TOP_MM = 2900
const FOUR_EAVES = ['east', 'north', 'south', 'west']

/** The corners of the eave line, 400 mm outside the plate line. */
const EAVE_SW = { x: -400, y: -400 }
const EAVE_SE = { x: 10400, y: -400 }
const EAVE_NE = { x: 10400, y: 8400 }
const EAVE_NW = { x: -400, y: 8400 }
/** The corners of the back line, 200 mm in from the eave line. */
const BACK_SW = { x: -200, y: -200 }
const BACK_SE = { x: 10200, y: -200 }
const BACK_NE = { x: 10200, y: 8200 }
const BACK_NW = { x: -200, y: 8200 }

const FLOORS: ExpectedTroughFloor[] = [
  { edgeId: 'south', height: TROUGH_FLOOR_MM, corners: [EAVE_SW, EAVE_SE, BACK_SE, BACK_SW] },
  { edgeId: 'east', height: TROUGH_FLOOR_MM, corners: [EAVE_SE, EAVE_NE, BACK_NE, BACK_SE] },
  { edgeId: 'north', height: TROUGH_FLOOR_MM, corners: [EAVE_NE, EAVE_NW, BACK_NW, BACK_NE] },
  { edgeId: 'west', height: TROUGH_FLOOR_MM, corners: [EAVE_NW, EAVE_SW, BACK_SW, BACK_NW] },
]

const FRONT = { kind: 'front', bottom: TROUGH_FLOOR_MM, top: EAVE_LINE_MM } as const
const BACK = { kind: 'back', bottom: TROUGH_FLOOR_MM, top: BACK_TOP_MM } as const

const FRONT_LININGS: ExpectedLining[] = [
  { ...FRONT, edgeId: 'south', from: EAVE_SE, to: EAVE_SW },
  { ...FRONT, edgeId: 'east', from: EAVE_NE, to: EAVE_SE },
  { ...FRONT, edgeId: 'north', from: EAVE_NW, to: EAVE_NE },
  { ...FRONT, edgeId: 'west', from: EAVE_SW, to: EAVE_NW },
]

const BACK_LININGS: ExpectedLining[] = [
  { ...BACK, edgeId: 'south', from: BACK_SW, to: BACK_SE },
  { ...BACK, edgeId: 'east', from: BACK_SE, to: BACK_NE },
  { ...BACK, edgeId: 'north', from: BACK_NE, to: BACK_NW },
  { ...BACK, edgeId: 'west', from: BACK_NW, to: BACK_SW },
]

describe('the box gutter of a hip roof', () => {
  const geometry = () => geometryOf(gutteredHipRoof())

  it('lays a level trough floor along each of the four eaves, mitered at the hips', () => {
    const { floors } = geometry().gutters

    expect(edgeIdsOf(floors)).toEqual(FOUR_EAVES)
    expect(floors.every((floor) => floor.roofId === HIP_ID)).toBe(true)
    for (const expected of FLOORS) expectTroughFloor(floors, expected)
  })

  it('lines the front of each trough up to the eave line, facing into the trough', () => {
    const { sides } = geometry().gutters

    expect(sides.filter((side) => side.kind === 'front')).toHaveLength(FRONT_LININGS.length)
    for (const expected of FRONT_LININGS) expectLining(sides, HIP_ID, expected)
  })

  it('lines the back of each trough up to the roof surface, facing toward the eave', () => {
    const { sides } = geometry().gutters

    expect(sides.filter((side) => side.kind === 'back')).toHaveLength(BACK_LININGS.length)
    for (const expected of BACK_LININGS) expectLining(sides, HIP_ID, expected)
  })

  it('closes no trough with an end face where two troughs meet on a hip', () => {
    const { floors, ends } = geometry().gutters

    expect(floors).toHaveLength(FLOORS.length)
    expect(ends).toEqual([])
  })

  it('cuts the trough into the lower plane of a mansard roof', () => {
    const mansard = gutteredHipRoof({
      pitch: 2,
      profile: { breaks: [{ height: 2000, pitchAbove: 0.5 }] },
    })

    const { floors, sides } = geometryOf(mansard).gutters

    expect(edgeIdsOf(floors)).toEqual(FOUR_EAVES)
    expectTroughFloor(floors, {
      edgeId: 'south',
      height: 2075,
      corners: [EAVE_SW, EAVE_SE, BACK_SE, BACK_SW],
    })
    expectLining(sides, HIP_ID, {
      edgeId: 'south',
      kind: 'back',
      from: BACK_SW,
      to: BACK_SE,
      bottom: 2075,
      top: 2600,
    })
  })
})

describe('the box gutter parts of a roof without a gutter', () => {
  it.each([
    ['hip', gutteredHipRoof()],
    ['gable', gutteredGableRoof()],
  ])('are empty on a %s roof, whose eave trim a gutter leaves as it is', (_form, roof) => {
    const bare = geometryOf(withoutGutter(roof))
    const guttered = geometryOf(roof)

    expect(bare.gutters).toEqual(NO_PARTS)
    expect(NO_GUTTER_PARTS).toEqual(NO_PARTS)
    expect(Object.values(NO_GUTTER_PARTS).every(Object.isFrozen)).toBe(true)
    expect(guttered.gutters.floors.length).toBeGreaterThan(0)
    expect(guttered.soffits).toEqual(bare.soffits)
    expect(guttered.fascias).toEqual(bare.fascias)
    expect(guttered.eaveEnds).toEqual(bare.eaveEnds)
  })
})

describe('the box gutter of a roof that is alone on its floor', () => {
  it('is the same when the roof is derived as one of a set of joined roofs', () => {
    const roof = gutteredHipRoof()
    const alone = placedOf(oneStory([roof]), roof.id)

    expect(deriveJoinedRoofGeometry(alone, []).gutters).toMatchObject(geometryOf(roof).gutters)
  })
})
