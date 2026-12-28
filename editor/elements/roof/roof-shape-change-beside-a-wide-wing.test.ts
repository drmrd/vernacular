import { describe, expect, it } from 'vitest'
import type { Roof, RoofGutter } from '../../../core'
import { hip, raised, withSides } from '../../../core/roof/ends-joining-another-roof-test-support'
import { withGutters } from './roof-gutter-inspector-test-support'
import { houseOf, inTwoPlanes, mainRoof, mansardMain } from './roof-shape-change-test-support'

const COPPER_GUTTER: RoofGutter = { kind: 'box', width: 150, depth: 80, liner: 'copper' }

type House = ReturnType<typeof houseOf>

/** A wing that is wider than it is deep and runs past the middle of the main roof. */
const wideWing = (): Roof => hip('wing', [2000, -2000, 10000, 5400])

/** A wing that is deeper than it is wide and runs as far into the main roof. */
const narrowWing = (): Roof => hip('wing', [4000, -3000, 8000, 5400])

const guttered = (roof: Roof, ...sides: string[]): Roof =>
  withGutters(roof, Object.fromEntries(sides.map((side) => [side, COPPER_GUTTER])))

function expectWing({ gablesOf, guttersOf }: House, gables: string[], gutters: string[]): void {
  expect({ gables: gablesOf('wing'), gutters: guttersOf('wing') }).toEqual({ gables, gutters })
}

describe('"Gable" on a wide wing that runs into a main roof', () => {
  it.each([
    {
      name: 'a mansard, which hides its inner end',
      main: mansardMain(),
      wing: wideWing(),
      gables: ['south', 'north'],
    },
    {
      name: 'a hip with lower eaves',
      main: mainRoof(),
      wing: raised(wideWing(), 1200),
      gables: ['south', 'north'],
    },
    {
      name: 'a gambrel, where a gable on its inner end would show',
      main: inTwoPlanes(mainRoof(), 'gambrel'),
      wing: wideWing(),
      gables: ['south'],
    },
  ])('takes the ridge toward $name', ({ main, wing, gables }) => {
    const house = houseOf([main, wing])

    house.press('wing', 'gable')

    expect(house.gablesOf('wing')).toEqual(gables)
  })
})

describe.each([
  { name: 'a wide wing', wing: wideWing() },
  { name: 'a narrow wing', wing: narrowWing() },
])('$name with gutters beside a main roof that changes', ({ wing }) => {
  const gabled = () => guttered(withSides(wing, { south: 'gable' }), 'east', 'north', 'west')

  it('keeps its ridge and its outer gutters while its inner end changes', () => {
    const house = houseOf([mainRoof(), gabled()])

    house.press('main', 'mansard')
    expectWing(house, ['south', 'north'], ['east', 'west'])

    house.press('main', 'hip')
    expectWing(house, ['south'], ['east', 'west'])
  })

  it('is given back whole by the undo of each press', () => {
    const before = [mainRoof(), gabled()]
    const house = houseOf(before)
    house.press('main', 'mansard')
    const besideTheMansard = structuredClone(house.standing())
    house.press('main', 'hip')

    house.dispatcher.undo()
    expect(house.standing()).toEqual(besideTheMansard)

    house.dispatcher.undo()
    expect(house.standing()).toEqual(before)
  })
})

describe('a wide wing with gables on its flanks', () => {
  it('stays the same roof through each press on the main roof', () => {
    const flankGables = withSides(wideWing(), { east: 'gable', west: 'gable' })
    const wing = guttered(flankGables, 'south', 'north')
    const house = houseOf([mansardMain(), wing])

    house.press('main', 'gable')
    expect(house.roofOf('wing')).toBe(wing)

    house.press('main', 'hip')
    expect(house.roofOf('wing')).toBe(wing)
  })

  it('keeps the ridge that the user turned through two presses on the main roof', () => {
    const house = houseOf([mansardMain(), guttered(wideWing(), 'south', 'north')])
    house.press('wing', 'gable')
    expect(house.gablesOf('wing')).toEqual(['south', 'north'])
    house.turnRidge('wing')
    const turned = guttered(house.roofOf('wing'), 'south', 'north')
    const turnedHouse = houseOf([mansardMain(), turned])

    turnedHouse.press('main', 'gable')
    expectWing(turnedHouse, ['east', 'west'], ['south', 'north'])

    turnedHouse.press('main', 'mansard')
    expectWing(turnedHouse, ['east', 'west'], ['south', 'north'])
  })
})

describe('"Gable" on a mansard and on a wing with a square plan', () => {
  it.each([
    { first: 'main', second: 'wing' },
    { first: 'wing', second: 'main' },
  ])('gives the same roofs with the $first roof pressed first', ({ first, second }) => {
    const house = houseOf([mansardMain(), hip('wing', [1000, -1000, 8600, 4800])])

    house.press(first, 'gable')
    house.press(second, 'gable')

    expect(house.gablesOf('main')).toEqual(['east', 'west'])
    expect(house.roofOf('main').pitch).toBe(0.75)
    expect(house.roofOf('main').profile).toBeUndefined()
    expect(house.gablesOf('wing')).toEqual(['south'])
  })
})

describe('a wing that runs into the side of a deep main roof', () => {
  const deepMain = (): Roof => hip('main', [0, 0, 6000, 12000])
  const sideWing = (): Roof => hip('wing', [-3000, 4000, 5400, 8000])

  it('changes its inner end when its gables are its second and fourth sides', () => {
    const house = houseOf([deepMain(), withSides(sideWing(), { west: 'gable' })])

    house.press('main', 'mansard')
    expect(house.gablesOf('wing')).toEqual(['east', 'west'])

    house.press('main', 'hip')
    expect(house.gablesOf('wing')).toEqual(['west'])
  })

  it('stays as it is between two walls, where it has two eaves and no gable', () => {
    const betweenWalls = withSides(sideWing(), { south: 'abutting', north: 'abutting' })
    const house = houseOf([deepMain(), betweenWalls])

    house.press('main', 'mansard')

    expect(house.roofOf('wing')).toBe(betweenWalls)
  })
})
