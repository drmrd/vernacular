import { describe, expect, it } from 'vitest'
import type { Porch } from '../model/porch'
import {
  bayAndArmPorch,
  entryBayPorch,
  insideCornerPorch,
  teePorch,
  threeSidedPorch,
  wrapAroundPorch,
} from './porch-inside-corner-samples-test-support'
import { bodySidesOf, storedFromEveryCorner } from './porch-roof-body-sides-test-support'
import { porchRoofSides } from './porch-roof-bodies'
import { clockwiseForm } from './porch-samples-test-support'

const SAMPLES: readonly [string, Porch][] = [
  ['the wrap-around porch', wrapAroundPorch()],
  ['the three-sided porch', threeSidedPorch()],
  ['the porch with one inside corner', insideCornerPorch()],
  ['the entry bay porch', entryBayPorch()],
  ['the T porch with its east end at 7000', teePorch(7000)],
  ['the T porch with its east end at 8000', teePorch(8000)],
  ['the T porch with its east end at 12000', teePorch(12_000)],
  ['the bay and arm porch with the bay at 3000', bayAndArmPorch(3000)],
]

/** The sides as text, in a fixed order, so the edge that a loop is stored from does not matter. */
function sidesAsText(porch: Porch): string[] {
  return porchRoofSides(porch)
    .map(({ edgeIds, kind }) => `${kind}:${edgeIds.join('>')}`)
    .sort()
}

describe.each(SAMPLES)('the roof of %s stored clockwise', (_name, porch) => {
  const clockwise = clockwiseForm(porch)

  it('divides into the same bodies, each with the same sides, as when it is stored counterclockwise', () => {
    expect(bodySidesOf(clockwise)).toStrictEqual(bodySidesOf(porch))
  })

  it('has the same roof sides, with their edges in the same order along each', () => {
    expect(sidesAsText(clockwise)).toStrictEqual(sidesAsText(porch))
  })

  it.each(storedFromEveryCorner(clockwise).map((stored, shift) => [shift, stored] as const))(
    'gives the same bodies and roof sides when the clockwise loop is stored from corner %i',
    (_shift, stored) => {
      expect(bodySidesOf(stored)).toStrictEqual(bodySidesOf(porch))
      expect(sidesAsText(stored)).toStrictEqual(sidesAsText(porch))
    },
  )
})

describe('the roof sides of the entry bay porch stored clockwise', () => {
  it('list the two front edges of the strip from west to east under one slope', () => {
    const slope = porchRoofSides(clockwiseForm(entryBayPorch())).find(({ edgeIds }) =>
      edgeIds.includes('front-west'),
    )

    expect(slope?.edgeIds).toStrictEqual(['front-west', 'front-east'])
  })
})
