import { describe, expect, it } from 'vitest'
import type { Roof } from '../model/roof'
import {
  gabledInEveryPressOrder,
  gableSidesOfEach,
  hip,
  joinedSidesOfEach,
  raised,
  withSides,
  type JoinedSides,
} from './ends-joining-another-roof-test-support'

const LOWER_PLATE_MM = -400
const STEEP_PITCH = 1.1

function noSidesOf(roofs: Roof[]): JoinedSides {
  return roofs.map(({ id }) => [id, []])
}

const house = (): Roof => hip('house', [0, 0, 9000, 7000])
const ell = (west: number): Roof => hip('ell', [west, 1000, 15000, 6000])
const wideMain = (): Roof => hip('main', [0, 0, 12000, 8000])

/** Roofs that lap by less than half the width of the lapping end, with the gables a press leaves. */
const SHALLOW_LAPS: [string, Roof[], JoinedSides][] = [
  [
    'a double-pile house whose back range is snapped 100 mm onto the front one',
    [hip('front', [-100, -100, 10100, 4500]), hip('back', [400, 4400, 9600, 8100])],
    [
      ['front', ['east', 'west']],
      ['back', ['east', 'west']],
    ],
  ],
  [
    'a house beside a lean-to that is deeper than the house',
    [hip('house', [-100, -100, 8000, 6100]), hip('lean-to', [7900, -600, 10600, 6600])],
    [
      ['house', ['east', 'west']],
      ['lean-to', ['south', 'north']],
    ],
  ],
  [
    'a rear wing snapped 100 mm onto the front range',
    [hip('front', [0, 0, 10000, 4600]), hip('back', [2500, 4500, 7500, 10600])],
    [
      ['front', ['east', 'west']],
      ['back', ['south', 'north']],
    ],
  ],
  [
    'a house and an ell in line that lap by 200 mm',
    [house(), ell(8800)],
    [
      ['house', ['east', 'west']],
      ['ell', ['east', 'west']],
    ],
  ],
  [
    'a house and an ell in line that lap by 1.5 m',
    [house(), ell(7500)],
    [
      ['house', ['east', 'west']],
      ['ell', ['east', 'west']],
    ],
  ],
  [
    'a house and a lower ell in line that lap by 200 mm',
    [house(), raised(ell(8800), LOWER_PLATE_MM)],
    [
      ['house', ['east', 'west']],
      ['ell', ['east', 'west']],
    ],
  ],
  [
    'a house and a lower ell in line that lap by 1.5 m',
    [house(), raised(ell(7500), LOWER_PLATE_MM)],
    [
      ['house', ['east', 'west']],
      ['ell', ['east', 'west']],
    ],
  ],
  [
    'two halves of a row that lap by 200 mm',
    [hip('first', [0, 0, 8200, 6000]), hip('second', [8000, 0, 16200, 6000])],
    [
      ['first', ['east', 'west']],
      ['second', ['east', 'west']],
    ],
  ],
  [
    'three roofs in a row',
    [
      hip('first', [0, 0, 8200, 6000]),
      hip('second', [8000, 0, 16200, 6000]),
      hip('third', [16000, 0, 24200, 6000]),
    ],
    [
      ['first', ['east', 'west']],
      ['second', ['east', 'west']],
      ['third', ['east', 'west']],
    ],
  ],
]

describe.each(SHALLOW_LAPS)('%s', (_case, roofs, gables) => {
  it('have no joined end', () => {
    expect(joinedSidesOfEach(roofs)).toEqual(noSidesOf(roofs))
  })

  it('get a gable on both ends of each roof, whatever the order of the presses', () => {
    for (const gabled of gabledInEveryPressOrder(roofs)) {
      expect(gableSidesOfEach(gabled)).toEqual(gables)
      expect(joinedSidesOfEach(gabled)).toEqual(noSidesOf(roofs))
    }
  })
})

const ENDS_THAT_STAY_FREE: [string, Roof[]][] = [
  [
    'a cross gable that ends 10 mm short of half its width into the main roof',
    [wideMain(), hip('wing', [4000, -4000, 8000, 1990])],
  ],
  [
    'a steeper cross gable drawn to the ridge of the main roof',
    [wideMain(), { ...hip('wing', [4000, -4000, 8000, 4000]), pitch: STEEP_PITCH }],
  ],
  [
    'a raised wing that ends half a millimeter past the ridge',
    [hip('main', [0, 0, 12000, 6000]), raised(hip('wing', [3000, -4000, 9000, 3000.5]), 500)],
  ],
  [
    'a house that ends past the middle of a narrow lean-to',
    [hip('house', [0, 0, 8000, 6000]), hip('lean-to', [6500, -500, 9200, 6500])],
  ],
  [
    'a house under a shed that starts at its ridge',
    [
      hip('house', [0, 0, 8000, 6000]),
      withSides(hip('shed', [0, 3000, 8000, 8500]), {
        south: 'abutting',
        east: 'gable',
        west: 'gable',
      }),
    ],
  ],
  [
    'a stem that runs 1 mm less than half its width into the bar of a T',
    [hip('bar', [0, 0, 12000, 3999]), hip('stem', [2000, 0, 10000, 7000])],
  ],
]

describe('an end within another roof', () => {
  it.each(ENDS_THAT_STAY_FREE)('is free on %s', (_case, roofs) => {
    expect(joinedSidesOfEach(roofs)).toEqual(noSidesOf(roofs))
  })

  it('joins on a raised wing that ends 1 mm past the ridge', () => {
    const wing = raised(hip('wing', [3000, -4000, 9000, 3001]), 500)

    expect(joinedSidesOfEach([hip('main', [0, 0, 12000, 6000]), wing])).toEqual([
      ['main', []],
      ['wing', ['north']],
    ])
  })

  it('joins on a stem that runs half its width into the bar of a T, within the tolerance', () => {
    const roofs = [hip('bar', [0, 0, 12000, 3999.5]), hip('stem', [2000, 0, 10000, 7000])]

    expect(joinedSidesOfEach(roofs)).toEqual([
      ['bar', []],
      ['stem', ['south']],
    ])
  })
})
