import { describe, expect, it } from 'vitest'
import { mainRoof } from '../roof/joined-roof-samples-test-support'
import { straightPorch, withoutPlateHeight } from '../roof/porch-run-on-test-support'
import { roofAreaAbove } from './roof-cover-from-above-test-support'
import { roofOfPorchBeside } from './porch-roof-node-test-support'

/**
 * A straight porch flush with both corners of a one-story hip house, 10000 wide and 2000 deep with a
 * pitch of 0.25, runs on past the wall to where its slope meets the roof of the house: 800 past it
 * with a plate of 2400, and 2000 past it with the wall height as the plate. A rule that drops a
 * run-on ending over open sky must leave these alone, because the house roof lies under the whole
 * far side of each.
 */
describe.each([
  ['with a plate of 2400', straightPorch(0, 10000), { west: 3000, east: 7000, north: 800 }],
  [
    'with the wall height as the plate',
    withoutPlateHeight(straightPorch(0, 10000)),
    { west: 4500, east: 5500, north: 2000 },
  ],
])('the roof of a straight porch on a one-story hip house, %s', (_name, porch, strip) => {
  it('covers the strip of the house roof between the wall and the run-on, all of it', () => {
    const roof = roofOfPorchBeside([mainRoof()], porch)

    const area = roofAreaAbove([roof], { ...strip, south: 0 })

    expect(area).toBe((strip.east - strip.west) * strip.north)
  })
})
