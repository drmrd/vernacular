import { describe, expect, it } from 'vitest'
import type { Roof } from '../model/roof'
import { wrapAroundPorch } from '../porch/porch-inside-corner-samples-test-support'
import { porchRoofBodies } from '../porch/porch-roof-bodies'
import {
  joinedSamplePorch,
  mainRoof,
  oneStory,
  sampleFloor,
  wallHeightPorch,
} from './joined-roof-samples-test-support'
import { placedRoofBodies } from './placed-roof-bodies'
import {
  abuttingSidesOf,
  cornersOf,
  porchBodiesOf,
  runOnOf,
  runOnsOf,
} from './porch-run-on-test-support'
import { roofSurfaceHeightAt } from './roof-surface-height'
import { sampleRoof } from './roof-samples-test-support'

const WALL_LINE_SOUTH_Y_MM = 0
const WALL_LINE_WEST_X_MM = 0
/** The run-on of the straight porch over the main eave, as ADR-0279 gives it today. */
const STRAIGHT_RUN_ON_Y_MM = 1500
const UPPER_FLOOR_ELEVATION_MM = 3000
const FAR_AWAY_MM = 20000
const STORY_AND_A_HALF_PLATE_MM = 3300

function movedEast(roof: Roof, distance: number): Roof {
  return {
    ...roof,
    outline: roof.outline.map((edge) => ({
      ...edge,
      start: { x: edge.start.x + distance, y: edge.start.y },
    })),
  }
}

/** The wrap-around porch keeps the abutting sides of its two bodies on the wall lines. */
function expectBodiesEndAtTheWallLines(
  porch = wrapAroundPorch(),
  building = oneStory([mainRoof()], [porch]),
): void {
  const placed = porchBodiesOf(building, porch)
  expect(placed.map(({ body }) => cornersOf(body.roof))).toStrictEqual(
    porchRoofBodies(porch).map(cornersOf),
  )
  expect(runOnsOf(building, porch)).toHaveLength(0)
  const [south, west] = placed.map(({ body }) => abuttingSidesOf(body.roof).flat())
  expect(south?.map(({ y }) => y)).toStrictEqual([WALL_LINE_SOUTH_Y_MM, WALL_LINE_SOUTH_Y_MM])
  expect(west?.map(({ x }) => x)).toStrictEqual([WALL_LINE_WEST_X_MM, WALL_LINE_WEST_X_MM])
}

describe('the roof bodies of a porch that places no run-on body', () => {
  it('places one body for a straight porch above the eave, run on as ADR-0279 gives it', () => {
    const porch = wallHeightPorch()

    const placed = porchBodiesOf(oneStory([mainRoof()], [porch]), porch)

    expect(placed).toHaveLength(1)
    expect(runOnOf(placed[0]!)).toBeUndefined()
    const [abutting] = abuttingSidesOf(placed[0]!.body.roof)
    expect(abutting?.map(({ y }) => y)).toStrictEqual([STRAIGHT_RUN_ON_Y_MM, STRAIGHT_RUN_ON_Y_MM])
  })

  it('places one body, ended at the wall, for a straight porch whose ridge is under the main eave', () => {
    const porch = joinedSamplePorch()

    const placed = porchBodiesOf(oneStory([mainRoof()], [porch]), porch)

    expect(placed).toHaveLength(1)
    expect(runOnOf(placed[0]!)).toBeUndefined()
    const [abutting] = abuttingSidesOf(placed[0]!.body.roof)
    expect(abutting?.map(({ y }) => y)).toStrictEqual([WALL_LINE_SOUTH_Y_MM, WALL_LINE_SOUTH_Y_MM])
  })

  it('places no run-on when the porch stands on a floor below the house roof', () => {
    const porch = wrapAroundPorch()
    const building = {
      floors: [
        sampleFloor('ground', 0, { porches: [porch] }),
        sampleFloor('upper', UPPER_FLOOR_ELEVATION_MM, { roofs: [mainRoof()] }),
      ],
    }

    expectBodiesEndAtTheWallLines(porch, building)
  })

  it('places no run-on when the house roof has its plate at the top of the porch roof, a story and a half', () => {
    const house = sampleRoof({}, { plateHeight: STORY_AND_A_HALF_PLATE_MM })
    const porch = wrapAroundPorch()

    expectBodiesEndAtTheWallLines(porch, oneStory([house], [porch]))
  })

  it('places no run-on when the house roof is nowhere near the wall of the porch', () => {
    const porch = wrapAroundPorch()

    expectBodiesEndAtTheWallLines(porch, oneStory([movedEast(mainRoof(), FAR_AWAY_MM)], [porch]))
  })

  it('places a house roof alone as one body that is not a run-on', () => {
    const placed = placedRoofBodies(oneStory([mainRoof()]))

    expect(placed.map(({ body }) => body.roof.id)).toStrictEqual([mainRoof().id])
    expect(runOnOf(placed[0]!)).toBeUndefined()
  })
})

/**
 * The wrap-around porch has a plate at 2400 and a pitch of 0.25 from its eave line at y = -2000,
 * and the main roof a plate at 2700 and a pitch of 0.5 from its wall at y = 0. At y = 800 both
 * stand at 3100, 2400 + 0.25 * 2800 = 2700 + 0.5 * 800, so the roof over the house, further in,
 * is the house roof. West of the house the west arm keeps the height of its own slope.
 */
describe('the roof height where a porch roof and the house roof meet, as it stands without a run-on', () => {
  const project = oneStory([mainRoof()], [wrapAroundPorch()])

  it.each([
    ['over the house roof where both slopes are as high', { x: 5000, y: 800 }, 3100],
    ['over the house roof, higher than the porch slope would be', { x: 5000, y: 1000 }, 3200],
    ['over the west arm of the porch', { x: -1000, y: 3000 }, 2650],
  ])('is as high as the slope %s', (_where, point, height) => {
    expect(roofSurfaceHeightAt(project, point)).toBeCloseTo(height, 6)
  })
})
