import { describe, expect, it } from 'vitest'
import type { Roof, RoofEdgeKind } from '../model/roof'
import { endsJoiningAnotherRoof } from './ends-joining-another-roof'
import {
  crossGableRoof,
  legARoof,
  legBRoof,
  mainRoof,
  roofOfCorners,
  sampleFloor,
  shortGableRoof,
} from './joined-roof-samples-test-support'
import { rotated, withKinds } from './roof-form-test-support'
import { rectangle, SAMPLE_PLATE_HEIGHT_MM } from './roof-samples-test-support'

/** Each roof of a floor, by id, with its joined sides. */
type JoinedSides = [roofId: string, sides: string[]][]

const THIRTY_DEGREES_RAD = Math.PI / 6

/** A hip over the rectangle, its sides south, east, north, and west. */
function hip(id: string, [west, south, east, north]: [number, number, number, number]): Roof {
  const corners = rectangle({ x: west, y: south }, { x: east, y: north })
  return roofOfCorners(
    id,
    corners.map((point) => ({ point, kind: 'eave' })),
  )
}

function raised(roof: Roof, rise: number): Roof {
  return { ...roof, plateHeight: SAMPLE_PLATE_HEIGHT_MM + rise }
}

function withSides(roof: Roof, kinds: Record<string, RoofEdgeKind>): Roof {
  return { ...roof, outline: withKinds(roof.outline, kinds) }
}

function turned(roof: Roof): Roof {
  return { ...roof, outline: rotated(roof.outline, THIRTY_DEGREES_RAD) }
}

function joinedSidesOf(roof: Roof, roofsOfTheFloor: Roof[]): string[] {
  const floor = sampleFloor('ground', 0, { roofs: roofsOfTheFloor })
  return [...endsJoiningAnotherRoof(roof, floor)].sort()
}

function joinedSidesOfEach(roofs: Roof[]): JoinedSides {
  return roofs.map((roof) => [roof.id, joinedSidesOf(roof, roofs)])
}

const firstOfTheEqualL = (): Roof => hip('first', [0, 0, 10000, 4000])
const secondOfTheEqualL = (): Roof => hip('second', [0, 0, 4000, 10000])
const barOfTheH = (): Roof => hip('bar', [0, 4000, 14000, 8000])
const wingsOfTheH = (): Roof[] => [
  hip('west-wing', [0, 0, 5000, 12000]),
  hip('east-wing', [9000, 0, 14000, 12000]),
]
const tower = (): Roof => hip('tower', [3000, 0, 7000, 10000])
/** The first body of the equal L is the main one, so the second gives way. */
const EQUAL_L_JOINED: JoinedSides = [
  ['first', []],
  ['second', ['south']],
]

const L_AND_T_PLANS: [string, Roof[], JoinedSides][] = [
  [
    'an L',
    [legARoof(), legBRoof()],
    [
      ['roof-leg-a', []],
      ['roof-leg-b', ['south']],
    ],
  ],
  ['an L of equal areas', [firstOfTheEqualL(), secondOfTheEqualL()], EQUAL_L_JOINED],
  [
    'a T',
    [hip('bar', [0, 0, 12000, 6000]), hip('stem', [4000, 0, 8000, 10000])],
    [
      ['bar', []],
      ['stem', ['south']],
    ],
  ],
  [
    'a T with the larger stem',
    [hip('stem', [2000, 0, 10000, 14000]), hip('bar', [0, 0, 12000, 5000])],
    [
      ['stem', ['south']],
      ['bar', []],
    ],
  ],
  [
    'a wide T',
    [hip('bar', [0, 0, 12000, 5000]), hip('stem', [2000, 0, 10000, 7000])],
    [
      ['bar', []],
      ['stem', ['south']],
    ],
  ],
  [
    'a wide L',
    [hip('main', [0, 0, 12000, 5000]), hip('wing', [0, 0, 8000, 7000])],
    [
      ['main', []],
      ['wing', ['south']],
    ],
  ],
]

const CROSS_H_AND_U_PLANS: [string, Roof[], JoinedSides][] = [
  [
    'a cross',
    [hip('bar', [0, 4000, 12000, 8000]), hip('stem', [4000, 0, 8000, 12000])],
    [
      ['bar', []],
      ['stem', []],
    ],
  ],
  [
    'an H',
    [...wingsOfTheH(), barOfTheH()],
    [
      ['west-wing', []],
      ['east-wing', []],
      ['bar', ['east', 'west']],
    ],
  ],
  [
    'a U',
    [
      hip('base', [0, 0, 14000, 5000]),
      hip('west-leg', [0, 0, 4000, 10000]),
      hip('east-leg', [10000, 0, 14000, 10000]),
    ],
    [
      ['base', []],
      ['west-leg', ['south']],
      ['east-leg', ['south']],
    ],
  ],
]

const PLANS_AROUND_THE_MAIN_ROOF: [string, Roof[], JoinedSides][] = [
  [
    'a cross gable that reaches the main ridge',
    [mainRoof(), crossGableRoof()],
    [
      ['roof-sample', []],
      ['roof-gable', []],
    ],
  ],
  [
    'a short cross gable',
    [mainRoof(), shortGableRoof()],
    [
      ['roof-sample', []],
      ['roof-gable', ['north']],
    ],
  ],
  [
    'a butted wing',
    [mainRoof(), hip('wing', [3000, 6000, 7000, 10000])],
    [
      ['roof-sample', []],
      ['wing', []],
    ],
  ],
  [
    'a raised tower',
    [mainRoof(), raised(tower(), 3300)],
    [
      ['roof-sample', []],
      ['tower', []],
    ],
  ],
  [
    'a lowered wing',
    [mainRoof(), raised(tower(), -500)],
    [
      ['roof-sample', []],
      ['tower', ['south']],
    ],
  ],
  [
    'a belvedere',
    [mainRoof(), raised(hip('belvedere', [4000, 2000, 6000, 4000]), 1800)],
    [
      ['roof-sample', []],
      ['belvedere', []],
    ],
  ],
]

describe('the ends of a roof that join another roof of its floor', () => {
  it.each([...L_AND_T_PLANS, ...CROSS_H_AND_U_PLANS, ...PLANS_AROUND_THE_MAIN_ROOF])(
    'are found on each roof of %s',
    (_plan, roofs, joined) => {
      expect(joinedSidesOfEach(roofs)).toEqual(joined)
    },
  )
})

describe('which body of two that run into each other gives way', () => {
  it('is the second in the list when the areas are equal, listed the other way around', () => {
    const roofs = [secondOfTheEqualL(), firstOfTheEqualL()]

    expect(joinedSidesOfEach(roofs)).toEqual([
      ['second', []],
      ['first', ['west']],
    ])
  })
})

describe('the joined ends of an L turned by 30 degrees', () => {
  it('are the sides of the L as drawn', () => {
    const roofs = [turned(legARoof()), turned(legBRoof())]

    expect(joinedSidesOfEach(roofs)).toEqual([
      ['roof-leg-a', []],
      ['roof-leg-b', ['south']],
    ])
  })

  it('still take the two areas as equal when the areas of the L are', () => {
    const roofs = [turned(firstOfTheEqualL()), turned(secondOfTheEqualL())]

    expect(joinedSidesOfEach(roofs)).toEqual(EQUAL_L_JOINED)
  })
})

describe('the joined ends and the kinds that the sides have now', () => {
  it.each<[string, Record<string, RoofEdgeKind>]>([
    ['a hip', {}],
    ['two gables', { south: 'gable', north: 'gable' }],
    ['a gable on the joined end', { south: 'gable' }],
    ['a gable on the free end', { north: 'gable' }],
  ])('are the same for a wing with %s', (_form, kinds) => {
    const wing = withSides(legBRoof(), kinds)

    expect(joinedSidesOf(wing, [legARoof(), wing])).toEqual(['south'])
  })

  it('never include an abutting side', () => {
    const wing = withSides(legBRoof(), { south: 'abutting' })

    expect(joinedSidesOf(wing, [legARoof(), wing])).toEqual([])
  })

  it('keep the other joined side of a roof that has one abutting side', () => {
    const bar = withSides(barOfTheH(), { west: 'abutting' })

    expect(joinedSidesOf(bar, [...wingsOfTheH(), bar])).toEqual(['east'])
  })
})

const pentagonWing = (): Roof =>
  roofOfCorners(
    'pentagon',
    [
      { x: 0, y: 0 },
      { x: 4000, y: 0 },
      { x: 4000, y: 10000 },
      { x: 2000, y: 11000 },
      { x: 0, y: 10000 },
    ].map((point) => ({ point, kind: 'eave' })),
  )
const triangleWing = (): Roof =>
  roofOfCorners(
    'triangle',
    [
      { x: 0, y: 0 },
      { x: 4000, y: 0 },
      { x: 2000, y: 10000 },
    ].map((point) => ({ point, kind: 'eave' })),
  )

describe('a roof with no joined end', () => {
  it.each<[string, Roof]>([
    ['a triangle', triangleWing()],
    ['a pentagon', pentagonWing()],
    ['a roof that the rules reject', { ...legBRoof(), pitch: 0 }],
  ])('is %s that runs into another roof', (_case, wing) => {
    expect(joinedSidesOf(wing, [legARoof(), wing])).toEqual([])
  })

  it('is the only roof of its floor', () => {
    expect(joinedSidesOf(legBRoof(), [legBRoof()])).toEqual([])
  })

  it('is a wing that runs only into a roof that the rules reject', () => {
    const rejected = { ...legARoof(), pitch: 0 }

    expect(joinedSidesOf(legBRoof(), [rejected, legBRoof()])).toEqual([])
  })

  it('is a roof of another floor, over or under the floor asked about', () => {
    expect(joinedSidesOf(legBRoof(), [legARoof()])).toEqual([])
  })
})
