import { describe, expect, it } from 'vitest'
import {
  firstTee,
  mirroredFirstTee,
  secondTee,
  threeRoofsFromOneCorner,
  threeRoofsWithSouthAndNorthGables,
  type Arrangement,
} from './roof-cover-arrangements-test-support'
import { coverFaultOf, roofsOf } from './roof-cover-from-above-test-support'

/**
 * Where a roof stands over another one that shares its plane, which of the two draws the plane
 * must be settled so that exactly one does. Seen from above, the roofs cover the outlines moved out
 * by their overhangs, no part of it bare, and no part of it drawn twice at one height.
 */
describe.each<[string, () => Arrangement]>([
  ['a T porch with a gable on the back edge east of its stem', firstTee],
  ['the mirror image of that T porch', mirroredFirstTee],
  ['a deeper and longer T porch whose stem is 3000 wide', secondTee],
  ['three house roofs from one corner, two of them with an east gable', threeRoofsFromOneCorner],
  [
    'three overlapping house roofs with gables on the south and north',
    threeRoofsWithSouthAndNorthGables,
  ],
])('the roofs of %s', (_name, arrangement) => {
  it('cover their outlines with overhangs, none of the cover bare or drawn twice', () => {
    const { project, outlines } = arrangement()

    expect(coverFaultOf(roofsOf(project), outlines)).toStrictEqual({
      missing: 0,
      twice: 0,
      outside: 0,
    })
  })
})
