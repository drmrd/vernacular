import { describe, expect, it } from 'vitest'
import type { Roof } from '../model/roof'
import {
  gabledInEveryPressOrder,
  gableSidesOfEach,
  hip,
  joinedSidesOf,
  joinedSidesOfEach,
  withSides,
  type JoinedSides,
} from './ends-joining-another-roof-test-support'

interface Plan {
  name: string
  roofs: Roof[]
  joined: JoinedSides
  gables: JoinedSides
}

const PLANS: Plan[] = [
  {
    name: 'an ell that runs through the house to its far end',
    roofs: [hip('house', [0, 0, 9000, 7000]), hip('ell', [0, 1000, 15000, 6000])],
    joined: [
      ['house', []],
      ['ell', ['west']],
    ],
    gables: [
      ['house', ['east', 'west']],
      ['ell', ['east']],
    ],
  },
  {
    name: 'three ranges stepped back from one corner',
    roofs: [
      hip('long', [0, 0, 12000, 5000]),
      hip('middle', [0, 0, 8000, 9000]),
      hip('deep', [0, 0, 4000, 13000]),
    ],
    joined: [
      ['long', ['west']],
      ['middle', []],
      ['deep', ['south']],
    ],
    gables: [
      ['long', ['east']],
      ['middle', ['south', 'north']],
      ['deep', ['north']],
    ],
  },
]

describe.each(PLANS)('the roofs of $name', ({ roofs, joined, gables }) => {
  it('have the same joined ends and gables whatever the order of the presses on "Gable"', () => {
    for (const gabled of gabledInEveryPressOrder(roofs)) {
      expect(joinedSidesOfEach(gabled)).toEqual(joined)
      expect(gableSidesOfEach(gabled)).toEqual(gables)
    }
  })
})

describe('the joined ends of a roof', () => {
  it('are the same beside a gabled roof as beside a hipped one', () => {
    const ell = hip('ell', [0, 1000, 15000, 6000])
    const gabledHouse = withSides(hip('house', [0, 0, 9000, 7000]), {
      east: 'gable',
      west: 'gable',
    })

    expect(joinedSidesOf(ell, [gabledHouse, ell])).toEqual(['west'])
  })
})
