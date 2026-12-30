import { describe, expect, it } from 'vitest'
import type { Roof } from '../../../core'
import {
  gableSidesOfEach,
  hip,
  raised,
  withSides,
  type JoinedSides,
} from '../../../core/roof/ends-joining-another-roof-test-support'
import type { RoofShapeChoice } from './roof-shape-change'
import {
  houseOf,
  inTwoPlanes,
  mainRoof,
  mansardMain,
  pressedIn,
  type Press,
} from './roof-shape-change-test-support'
import { TERNE_GUTTER } from './roof-gutter-inspector-test-support'

/** A wing that ends near the far eave of the main roof: a plain main roof does not hide that end. */
const wingToTheFarSlope = (): Roof => hip('wing', [4000, -3000, 8000, 5400])

/** The wing as "Gable" leaves it beside a mansard or a gambrel, which hides its inner end. */
const gabledAtBothEnds = (): Roof =>
  withSides(wingToTheFarSlope(), { south: 'gable', north: 'gable' })

/** The wing as "Gable" leaves it beside a plain main roof. */
const gabledAtItsFreeEnd = (): Roof => withSides(wingToTheFarSlope(), { south: 'gable' })

/** A wing that is wider than it is deep. */
const wideWing = (): Roof => hip('wing', [2000, -2000, 10000, 5400])

interface TwoRoofPlan {
  name: string
  main: Roof
  wing: Roof
  gables: JoinedSides
}

const FREE_END_ONLY: JoinedSides = [
  ['main', ['east', 'west']],
  ['wing', ['south']],
]
const BOTH_ENDS: JoinedSides = [
  ['main', ['east', 'west']],
  ['wing', ['south', 'north']],
]

const TWO_ROOF_PLANS: TwoRoofPlan[] = [
  {
    name: 'a mansard and a wing on the same plate',
    main: mansardMain(),
    wing: wingToTheFarSlope(),
    gables: FREE_END_ONLY,
  },
  {
    name: 'a gambrel and a wing on the same plate',
    main: inTwoPlanes(mainRoof(), 'gambrel'),
    wing: wingToTheFarSlope(),
    gables: FREE_END_ONLY,
  },
  {
    name: 'a mansard and a wing on a plate 1200 mm higher',
    main: mansardMain(),
    wing: raised(wingToTheFarSlope(), 1200),
    gables: BOTH_ENDS,
  },
  {
    name: 'a gambrel and a wing on a plate 900 mm higher',
    main: inTwoPlanes(mainRoof(), 'gambrel'),
    wing: raised(wingToTheFarSlope(), 900),
    gables: BOTH_ENDS,
  },
  {
    name: 'a mansard and a wing that is wider than it is deep',
    main: mansardMain(),
    wing: wideWing(),
    gables: FREE_END_ONLY,
  },
]

describe.each(TWO_ROOF_PLANS)('"Gable" on $name', ({ main, wing, gables }) => {
  it('gives the same roofs whichever roof is pressed first', () => {
    const mainFirst = pressedIn(
      [main, wing],
      [
        ['main', 'gable'],
        ['wing', 'gable'],
      ],
    )
    const wingFirst = pressedIn(
      [main, wing],
      [
        ['wing', 'gable'],
        ['main', 'gable'],
      ],
    )

    expect(gableSidesOfEach(mainFirst)).toEqual(gables)
    expect(wingFirst).toEqual(mainFirst)
  })
})

describe('"Gable" on three roofs in a row, each running into the next', () => {
  it('gives the same roofs in every order of the presses', () => {
    const row = [
      mansardMain(),
      inTwoPlanes(hip('wing', [4000, -9000, 8000, 5400]), 'mansard'),
      hip('ell', [0, -7000, 7600, -4000]),
    ]
    const orders = [
      ['main', 'wing', 'ell'],
      ['main', 'ell', 'wing'],
      ['wing', 'main', 'ell'],
      ['wing', 'ell', 'main'],
      ['ell', 'main', 'wing'],
      ['ell', 'wing', 'main'],
    ]

    for (const order of orders) {
      const gabled = pressedIn(
        row,
        order.map((roofId): Press => [roofId, 'gable']),
      )
      expect(gableSidesOfEach(gabled)).toEqual([
        ['main', ['east', 'west']],
        ['wing', ['south']],
        ['ell', ['west']],
      ])
    }
  })
})

describe('a press that changes the pitch or the profile of a roof', () => {
  it.each<{ shape: RoofShapeChoice; main: Roof; wing: Roof; gables: string[] }>([
    { shape: 'gable', main: mansardMain(), wing: gabledAtBothEnds(), gables: ['south'] },
    { shape: 'hip', main: mansardMain(), wing: gabledAtBothEnds(), gables: ['south'] },
    { shape: 'shed', main: mansardMain(), wing: gabledAtBothEnds(), gables: ['south'] },
    { shape: 'mansard', main: mainRoof(), wing: gabledAtItsFreeEnd(), gables: ['south', 'north'] },
    { shape: 'gambrel', main: mainRoof(), wing: gabledAtItsFreeEnd(), gables: ['south', 'north'] },
  ])('to $shape judges the end of a gabled wing again', ({ shape, main, wing, gables }) => {
    const { press, gablesOf } = houseOf([main, wing])

    press('main', shape)

    expect(gablesOf('wing')).toEqual(gables)
  })

  it('judges the end of a gambrel wing again and keeps its pitch and its profile', () => {
    const wing = inTwoPlanes(hip('wing', [4000, -3000, 8000, 4500]), 'gambrel')
    const gambrel = withSides(wing, { south: 'gable' })
    const { press, standing } = houseOf([mainRoof(), gambrel])

    press('main', 'mansard')

    expect(standing()[1]).toEqual(withSides(gambrel, { north: 'gable' }))
  })

  it('is taken back whole by one undo and set again whole by one redo', () => {
    const gutteredEnd = gabledAtItsFreeEnd().outline.map((edge) =>
      edge.id === 'north' ? { ...edge, gutter: TERNE_GUTTER } : edge,
    )
    const before = [mainRoof(), { ...gabledAtItsFreeEnd(), outline: gutteredEnd }]
    const { dispatcher, press, standing } = houseOf(before)
    press('main', 'mansard')
    const after = structuredClone(standing())
    expect(after[1]).toEqual(gabledAtBothEnds())

    dispatcher.undo()
    expect(standing()).toEqual(before)
    expect(dispatcher.canUndo()).toBe(false)

    dispatcher.redo()
    expect(standing()).toEqual(after)
  })
})

describe('a press on a roof leaves another roof as it is', () => {
  it('when the user turned its ridge, so that its gables stand on no joined end', () => {
    const turned = withSides(wingToTheFarSlope(), { east: 'gable', west: 'gable' })
    const { press, standing } = houseOf([mansardMain(), turned])

    press('main', 'gable')

    expect(standing()[1]).toBe(turned)
  })

  it('when its joined end has a gable that the button would not have put there', () => {
    const ell = hip('ell', [9000, 2000, 16000, 5000])
    const wing = gabledAtBothEnds()
    const { press, standing } = houseOf([mainRoof(), wing, ell])

    press('ell', 'mansard')

    expect(standing()[1]).toBe(wing)
  })

  it('when the user hipped its free end, so that it reads as no form', () => {
    const hippedFront = withSides(wingToTheFarSlope(), { north: 'gable' })
    const { press, standing } = houseOf([mansardMain(), hippedFront])

    press('main', 'gable')

    expect(standing()[1]).toBe(hippedFront)
  })

  it.each([
    { name: 'a hip', wing: wingToTheFarSlope() },
    {
      name: 'a shed whose eave is the joined end',
      wing: withSides(wingToTheFarSlope(), { south: 'gable', east: 'gable', west: 'gable' }),
    },
  ])('when it is $name', ({ wing }) => {
    const { press, standing } = houseOf([mainRoof(), wing])

    press('main', 'mansard')

    expect(standing()[1]).toBe(wing)
  })

  it('when the change would take its last gable', () => {
    const againstAWall = withSides(wingToTheFarSlope(), { south: 'abutting', north: 'gable' })
    const { press, standing } = houseOf([mansardMain(), againstAWall])

    press('main', 'gable')

    expect(standing()[1]).toBe(againstAWall)
  })

  it('when the two do not overlap', () => {
    const barn = withSides(hip('barn', [20000, 0, 24000, 9000]), { south: 'gable', north: 'gable' })
    const { press, standing } = houseOf([mansardMain(), barn])

    press('main', 'gable')

    expect(standing()[1]).toBe(barn)
  })
})

describe('a wing whose ridge the user turned', () => {
  it('keeps its ridge when the end it runs into the main roof with becomes a joined end', () => {
    const turned = withSides(wideWing(), { south: 'gable', north: 'gable' })
    const { press, gablesOf } = houseOf([mansardMain(), turned])

    press('main', 'gable')

    expect(gablesOf('wing')).toEqual(['south'])
  })
})
