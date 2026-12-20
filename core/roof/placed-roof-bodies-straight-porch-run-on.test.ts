import { describe, expect, it } from 'vitest'
import { mainRoof, oneStory } from './joined-roof-samples-test-support'
import {
  abuttingSidesOf,
  baseBodiesOf,
  rectangle,
  runOnCornersOf,
  runOnOf,
  runOnsOf,
  straightPorch,
  withoutPlateHeight,
} from './porch-run-on-test-support'
import { roofSurfaceHeightAt } from './roof-surface-height'

/**
 * A straight porch that lies flush with a corner of a hip house is one that ADR-0279 refuses: the
 * hip of the house slopes away along its end. Its roof keeps its one body, ended at the wall, and
 * gets the run-on body of a wrap-around porch. The porch has a plate of 2400, a pitch of 0.25, and a
 * depth of 2000, so its slope stands at 2400 + 0.25 * 2000 = 2900 at the wall. The house slope, 2700
 * at the wall with a pitch of 0.5, meets it after (2900 - 2700) / (0.5 - 0.25) = 800 mm. Without a
 * plate height the porch slope stands at 2700 + 500 = 3200 at the wall and the slopes meet after
 * (3200 - 2700) / 0.25 = 2000 mm.
 */
describe('the run-on body of a straight porch that lies flush with the corner of a hip house', () => {
  it('places the body as it stands today, ended at the wall, then a run-on 800 mm past the wall', () => {
    const porch = straightPorch(0, 10000)
    const building = oneStory([mainRoof()], [porch])

    const [base] = baseBodiesOf(building, porch)
    const runOns = runOnsOf(building, porch)
    expect(runOns).toHaveLength(1)
    const [runOn] = runOns

    expect(
      abuttingSidesOf(base!.body.roof)
        .flat()
        .map(({ y }) => y),
    ).toStrictEqual([0, 0])
    expect(runOnOf(runOn!)).toStrictEqual(base!.body.roof)
    expect(runOnCornersOf(building, porch)).toStrictEqual([
      rectangle({ west: 0, south: -2000, east: 10000, north: 800 }),
    ])
    expect([runOn!.body.roof.overhang, runOn!.body.roof.rakeOverhang]).toStrictEqual([0, 0])
  })

  it('places the run-on of a porch that lies flush with one corner only, 800 mm past the wall', () => {
    const porch = straightPorch(0, 6000)

    expect(runOnCornersOf(oneStory([mainRoof()], [porch]), porch)).toStrictEqual([
      rectangle({ west: 0, south: -2000, east: 6000, north: 800 }),
    ])
  })

  it('places the run-on 2000 mm past the wall when the plate is the wall height', () => {
    const porch = withoutPlateHeight(straightPorch(0, 10000))

    expect(runOnCornersOf(oneStory([mainRoof()], [porch]), porch)).toStrictEqual([
      rectangle({ west: 0, south: -2000, east: 10000, north: 2000 }),
    ])
  })

  it.each([
    [
      'over the south slope of the house, where the porch slope is higher',
      { x: 5000, y: 400 },
      3000,
    ],
    ['over the house where both slopes are as high', { x: 5000, y: 800 }, 3100],
    ['over the house where the house slope is higher', { x: 5000, y: 1000 }, 3200],
  ])('has the height of the slope %s', (_where, point, height) => {
    const building = oneStory([mainRoof()], [straightPorch(0, 10000)])

    expect(roofSurfaceHeightAt(building, point)).toBeCloseTo(height, 6)
  })
})
