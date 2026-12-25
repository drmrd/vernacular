import { describe, expect, it } from 'vitest'
import { setBay, type BayChanges } from '../commands/handlers/bay-commands'
import {
  GROUND_FLOOR_ID,
  bayDispatcher,
  expectMessage,
  groundBays,
  projectWithBays,
  refusalOf,
} from '../commands/handlers/bay-commands-test-support'
import type { Bay } from '../model/bay'
import { HOUSE_WALL_THICKNESS_MM, southBay } from './bay-house-test-support'
import { BAY_MESSAGES } from './bay-messages'
import { checkBaySize } from './bay-rules'
import { sampleBay, sampleBowBay, sampleBoxBay } from './bay-test-support'

const SOUTH_WALL = {
  start: { x: 0, y: 0 },
  end: { x: 8000, y: 0 },
  thickness: HOUSE_WALL_THICKNESS_MM,
}
const FRONT_TOO_SKEWED = 'The front of a bay must stand within 30 degrees of the line of the wall'
const FRONT_CORNER_TOO_FLAT = 'Each side of a bay must turn at least 15 degrees from the front'

function refusal(bay: Bay): string | undefined {
  return checkBaySize(bay, SOUTH_WALL)
}

/** The box bay 1800 wide on the south wall, with a depth at each side. */
function box(depth: number, endDepth: number): Bay {
  return sampleBoxBay({ side: 'negative', depth, endDepth })
}

describe('the least depth at the second side of a bay', () => {
  it.each([149, NaN, Infinity])('refuses an end depth of %d as too shallow', (endDepth) => {
    expect(refusal(box(600, endDepth))).toBe(BAY_MESSAGES.depthTooSmall)
  })

  it('accepts an end depth of 150', () => {
    expect(refusal(box(600, 150))).toBeUndefined()
  })

  it('leaves a bow alone, which has no second depth', () => {
    expect(refusal(sampleBowBay({ side: 'negative', endDepth: 10 }))).toBeUndefined()
  })
})

describe('the angle of the front of a bay to its wall', () => {
  it('may be a little under 30 degrees', () => {
    expect(refusal(box(600, 1600))).toBeUndefined()
    expect(refusal(southBay({ endDepth: 1000 }))).toBeUndefined()
  })

  it.each([
    { sides: 'the end side is much deeper', bay: box(600, 1700) },
    { sides: 'the start side is much deeper', bay: box(1700, 600) },
    { sides: 'a side at 45 degrees also turns too little', bay: southBay({ endDepth: 1100 }) },
  ])('is refused past 30 degrees when $sides', ({ bay }) => {
    expect(refusal(bay)).toBe(FRONT_TOO_SKEWED)
    expect(Object.values(BAY_MESSAGES)).toContain(FRONT_TOO_SKEWED)
  })
})

describe('the front of a canted bay with two depths', () => {
  const narrow = (depth: number, endDepth: number) => southBay({ width: 1500, depth, endDepth })

  it('is refused when the line between its corners is shorter than 300', () => {
    expect(refusal(narrow(600, 650))).toBe(BAY_MESSAGES.frontTooShort)
  })

  it('is accepted when the line between its corners is at least 300', () => {
    // The sides leave 290 of the width, and the front that slants across it is 306.8 long.
    expect(refusal(narrow(555, 655))).toBeUndefined()
  })

  it('is refused as too short when the sides cross', () => {
    expect(refusal(narrow(600, 1000))).toBe(BAY_MESSAGES.frontTooShort)
  })
})

describe('the turn of each side of a bay at its front corner', () => {
  const flat = (depth: number, endDepth: number) => southBay({ sideAngle: 20, depth, endDepth })

  it.each([
    { corner: 'start', depth: 300, endDepth: 400 },
    { corner: 'end', depth: 400, endDepth: 300 },
  ])('is refused under 15 degrees at the $corner corner', ({ depth, endDepth }) => {
    expect(refusal(flat(depth, endDepth))).toBe(FRONT_CORNER_TOO_FLAT)
    expect(Object.values(BAY_MESSAGES)).toContain(FRONT_CORNER_TOO_FLAT)
  })

  it('is accepted when both corners turn at least 15 degrees', () => {
    expect(refusal(flat(300, 330))).toBeUndefined()
  })
})

describe('a command that skews the front of a stored bay too far', () => {
  it('is refused by the front rule and changes nothing', () => {
    const stored = sampleBoxBay({ depth: 600, facets: [] })
    const project = projectWithBays({ ground: [stored] })
    const before = structuredClone(project)

    const rejection = refusalOf(
      bayDispatcher(project),
      setBay(GROUND_FLOOR_ID, 'bay-1', { endDepth: 1700 }),
    )

    expect(rejection.rule).toBe('bay/front')
    expectMessage(rejection, FRONT_TOO_SKEWED)
    expect(project).toEqual(before)
  })
})

/** Stored canted bays whose sides cross, each with a change that makes them overlap less. */
const REPAIRS_OF_A_CROSSED_BAY: { repair: string; values: Partial<Bay>; change: BayChanges }[] = [
  {
    repair: 'an end depth is first given',
    values: { width: 1000, sideAngle: 80, endSideAngle: 30 },
    change: { endDepth: 550 },
  },
  {
    repair: 'a bay with two depths is widened',
    values: { width: 1500, depth: 1200, endDepth: 1300 },
    change: { width: 2400 },
  },
  {
    repair: 'the deeper side is brought back to the depth of the other',
    values: { width: 1000, endDepth: 1000 },
    change: { endDepth: 600 },
  },
]

describe('a stored bay whose sides cross', () => {
  it.each(REPAIRS_OF_A_CROSSED_BAY)('can be changed when $repair', ({ values, change }) => {
    const stored = sampleBay({ ...values, facets: [] })
    const project = projectWithBays({ ground: [stored] })

    bayDispatcher(project).dispatch(setBay(GROUND_FLOOR_ID, 'bay-1', change))

    expect(groundBays(project)?.[0]).toEqual({ ...stored, ...change })
  })
})
