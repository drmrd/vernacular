import { describe, expect, it } from 'vitest'
import type { Roof } from '../model/roof'
import {
  hip,
  joinedSidesOfEach,
  raised,
  turned,
  withSides,
  type JoinedSides,
} from './ends-joining-another-roof-test-support'
import { legARoof, legBRoof, mainRoof, roofOfCorners } from './joined-roof-samples-test-support'
import { withKinds } from './roof-form-test-support'

/** A five-sided wing across the main roof, smaller than it. */
const fiveSidedWing = (): Roof =>
  roofOfCorners(
    'pentagon',
    [
      { x: 0, y: 0 },
      { x: 4000, y: 0 },
      { x: 4000, y: 8000 },
      { x: 2000, y: 9000 },
      { x: 0, y: 8000 },
    ].map((point) => ({ point, kind: 'eave' })),
  )

describe('the larger roof of two that run into each other', () => {
  it.each<[string, Roof]>([
    ['has an abutting side there', withSides(legBRoof(), { south: 'abutting' })],
    ['has five sides', fiveSidedWing()],
  ])('keeps its gables when the smaller one %s', (_case, wing) => {
    expect(joinedSidesOfEach([legARoof(), wing])).toEqual([
      ['roof-leg-a', []],
      [wing.id, []],
    ])
  })
})

describe('a smaller roof that lies wholly within the larger one', () => {
  it('does not run into it, so the larger roof keeps its joined end', () => {
    const tower = raised(hip('tower', [0, 0, 4000, 6000]), 500)

    expect(joinedSidesOfEach([mainRoof(), tower])).toEqual([
      ['roof-sample', ['west']],
      ['tower', []],
    ])
  })
})

describe('two roofs that overlap by a few millimeters', () => {
  it('do not join, as a wing run 3 mm into the main roof', () => {
    const wing = hip('wing', [3000, 5997, 7000, 10000])

    expect(joinedSidesOfEach([mainRoof(), wing])).toEqual([
      ['roof-sample', []],
      ['wing', []],
    ])
  })
})

describe('two roofs that overlap by less than the outline tolerance', () => {
  it.each<[string, Roof[], JoinedSides]>([
    [
      'a wing butted on the main roof',
      [mainRoof(), hip('wing', [3000, 5999.5, 7000, 10000])],
      [
        ['roof-sample', []],
        ['wing', []],
      ],
    ],
    [
      'two halves of one long roof',
      [hip('west-half', [0, 0, 6000, 6000]), hip('east-half', [5999.5, 0, 11000, 6000])],
      [
        ['west-half', []],
        ['east-half', []],
      ],
    ],
  ])('only touch, as %s', (_case, roofs, joined) => {
    expect(joinedSidesOfEach(roofs)).toEqual(joined)
  })
})

/** The main roof with gables east and west and no rake overhang, so its footprint ends on them. */
function gabledMainWithoutRake(): Roof {
  const roof = mainRoof()
  const outline = withKinds(roof.outline, { east: 'gable', west: 'gable' })
  return { ...roof, outline, rakeOverhang: 0 }
}

/** A raised wing whose east side is in line with the east gable of the main roof. */
const wingInLineWithTheGable = (): Roof => ({
  ...hip('wing', [6000, 2000, 10000, 10000]),
  plateHeight: 3200,
})

describe('a wing with a side end on a gable edge of the roof it runs into', () => {
  it.each<[string, (roof: Roof) => Roof]>([
    ['as drawn', (roof) => roof],
    ['turned by 30 degrees', turned],
  ])('has a free end as beside a hip, %s', (_case, placed) => {
    const roofs = [placed(gabledMainWithoutRake()), placed(wingInLineWithTheGable())]

    expect(joinedSidesOfEach(roofs)).toEqual([
      ['roof-sample', []],
      ['wing', []],
    ])
  })
})
