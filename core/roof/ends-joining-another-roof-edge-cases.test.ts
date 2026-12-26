import { describe, expect, it } from 'vitest'
import type { Roof } from '../model/roof'
import {
  hip,
  joinedSidesOfEach,
  raised,
  withSides,
  type JoinedSides,
} from './ends-joining-another-roof-test-support'
import { legARoof, legBRoof, mainRoof, roofOfCorners } from './joined-roof-samples-test-support'

/** The first leg of the L with its corners stored clockwise. */
const clockwiseLegA = (): Roof =>
  roofOfCorners(
    'roof-leg-a',
    [
      { x: 0, y: 0 },
      { x: 0, y: 6000 },
      { x: 10000, y: 6000 },
      { x: 10000, y: 0 },
    ].map((point) => ({ point, kind: 'eave' })),
  )

function withoutPlateHeight(roof: Roof): Roof {
  const bare = { ...roof }
  delete bare.plateHeight
  return bare
}

const OUTLINE_AND_HEIGHT_PLANS: [string, Roof[], JoinedSides][] = [
  [
    'none for a steep belvedere, though its gables would show over the roof that holds all of it',
    [mainRoof(), { ...raised(hip('belvedere', [4000, 2000, 6000, 4000]), 800), pitch: 1.5 }],
    [
      ['roof-sample', []],
      ['belvedere', []],
    ],
  ],
  [
    'none for a wing with no stored plate height that stands above a lower main roof',
    [{ ...legARoof(), plateHeight: 2000 }, withoutPlateHeight(legBRoof())],
    [
      ['roof-leg-a', []],
      ['roof-leg-b', []],
    ],
  ],
  [
    'those of the L when the main roof is stored clockwise',
    [clockwiseLegA(), legBRoof()],
    [
      ['roof-leg-a', []],
      ['roof-leg-b', ['south']],
    ],
  ],
  [
    'none for two roofs that overlap at a corner only',
    [mainRoof(), hip('corner', [8000, 4000, 12000, 10000])],
    [
      ['roof-sample', []],
      ['corner', []],
    ],
  ],
  [
    'found where the slope of the roof it joins reaches above the plate of the wing',
    [mainRoof(), raised(hip('wing', [3000, 2000, 7000, 10000]), 300)],
    [
      ['roof-sample', []],
      ['wing', ['south']],
    ],
  ],
  [
    'none for a side whose other end lies on the main eave, below the plate of the wing',
    [mainRoof(), raised(hip('wing', [3000, 0, 14000, 3000]), 300)],
    [
      ['roof-sample', []],
      ['wing', []],
    ],
  ],
  [
    'found for an end within the outline tolerance but just past the far eave',
    [mainRoof(), hip('wing', [3000, -0.5, 7000, 10000])],
    [
      ['roof-sample', []],
      ['wing', ['south']],
    ],
  ],
]

const GABLE_TRIAL_PLANS: [string, Roof[], JoinedSides][] = [
  [
    'with an abutting side of the roof kept abutting, which lifts the inner gable into sight',
    [mainRoof(), withSides(hip('wing', [3000, -1000, 7000, 3500]), { east: 'abutting' })],
    [
      ['roof-sample', []],
      ['wing', ['north']],
    ],
  ],
  [
    'with gables on both ends, which lets a wide wing rise over a steeper main roof',
    [{ ...mainRoof(), pitch: 0.8 }, hip('wing', [1000, -1000, 9000, 4500])],
    [
      ['roof-sample', []],
      ['wing', ['north']],
    ],
  ],
]

const NEARLY_EQUAL_AREA_PLANS: [string, Roof[], JoinedSides][] = [
  [
    'the smaller body of an L when the larger one is listed second',
    [legBRoof(), legARoof()],
    [
      ['roof-leg-b', ['south']],
      ['roof-leg-a', []],
    ],
  ],
  [
    'the second body when its area is larger by less than the tolerance',
    [hip('first', [0, 0, 10000, 4000]), hip('second', [0, 0, 4000, 10000.0001])],
    [
      ['first', []],
      ['second', ['south']],
    ],
  ],
]

describe('the joined ends of two roofs', () => {
  it.each(OUTLINE_AND_HEIGHT_PLANS)('are %s', (_case, roofs, joined) => {
    expect(joinedSidesOfEach(roofs)).toEqual(joined)
  })
})

describe('the gable that an end is judged by', () => {
  it.each(GABLE_TRIAL_PLANS)('is tried %s', (_case, roofs, joined) => {
    expect(joinedSidesOfEach(roofs)).toEqual(joined)
  })
})

describe('the body that gives way when two run into each other', () => {
  it.each(NEARLY_EQUAL_AREA_PLANS)('is %s', (_case, roofs, joined) => {
    expect(joinedSidesOfEach(roofs)).toEqual(joined)
  })
})
