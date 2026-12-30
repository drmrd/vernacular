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
import { DERIVED_COORDINATE_GRID_MM } from '../geometry/tolerance'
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

/** The canted bay on the south wall with both sides at 20 degrees and a depth at each. */
function bayAt20Degrees(depth: number, endDepth: number): Bay {
  return southBay({ sideAngle: 20, depth, endDepth })
}

describe('the least depth at the second side of a bay', () => {
  it.each([149, 149.99, NaN, Infinity])('refuses an end depth of %s as too shallow', (endDepth) => {
    expect(refusal(box(600, endDepth))).toBe(BAY_MESSAGES.leftSideTooShallow)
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
  it.each([
    { corner: 'start', depth: 300, endDepth: 400 },
    { corner: 'end', depth: 400, endDepth: 300 },
  ])('is refused under 15 degrees at the $corner corner', ({ depth, endDepth }) => {
    expect(refusal(bayAt20Degrees(depth, endDepth))).toBe(FRONT_CORNER_TOO_FLAT)
    expect(Object.values(BAY_MESSAGES)).toContain(FRONT_CORNER_TOO_FLAT)
  })

  it('is accepted when both corners turn at least 15 degrees', () => {
    expect(refusal(bayAt20Degrees(300, 330))).toBeUndefined()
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

describe('the turn of each side of a bay with a side angle of its own', () => {
  const at20And60 = (depth: number, endDepth: number) =>
    southBay({ sideAngle: 20, endSideAngle: 60, depth, endDepth })
  const at60And20 = (depth: number, endDepth: number) =>
    southBay({ sideAngle: 60, endSideAngle: 20, depth, endDepth })

  it.each([
    { angles: '20 and 60', deeper: 'start', bay: at20And60(450, 300) },
    { angles: '60 and 20', deeper: 'end', bay: at60And20(300, 450) },
  ])('is enough at $angles degrees with the $deeper side deeper', ({ bay }) => {
    expect(refusal(bay)).toBeUndefined()
  })

  it.each([
    { angles: '20 and 60', deeper: 'end', bay: at20And60(300, 450) },
    { angles: '60 and 20', deeper: 'start', bay: at60And20(450, 300) },
  ])('is too little at $angles degrees with the $deeper side deeper', ({ bay }) => {
    expect(refusal(bay)).toBe(FRONT_CORNER_TOO_FLAT)
  })
})

describe('the limits on the front of a bay with two depths', () => {
  it.each([
    { limit: 'a front at 29.994 degrees to the wall', bay: box(600, 1639) },
    { limit: 'a corner that turns 15.35 degrees', bay: bayAt20Degrees(300, 350) },
  ])('accept $limit', ({ bay }) => {
    expect(refusal(bay)).toBeUndefined()
  })

  it.each([
    { limit: 'a front at 30.018 degrees', bay: box(600, 1640), message: FRONT_TOO_SKEWED },
    {
      limit: 'a corner of 14.77 degrees',
      bay: bayAt20Degrees(300, 355),
      message: FRONT_CORNER_TOO_FLAT,
    },
  ])('refuse $limit', ({ bay, message }) => {
    expect(refusal(bay)).toBe(message)
  })
})

/** Stored bays that each break one rule of the second depth, though their sides do not cross. */
const SKEWED_BOX = sampleBoxBay({ depth: 600, endDepth: 1700, facets: [] })
const FLAT_CANTED_BAY = sampleBay({ sideAngle: 20, depth: 300, endDepth: 400, facets: [] })
const SHALLOW_BOX = sampleBoxBay({ depth: 600, endDepth: 100, facets: [] })

function dispatcherWith(stored: Bay) {
  const project = projectWithBays({ ground: [stored] })
  return { project, dispatcher: bayDispatcher(project) }
}

describe('a stored bay that already breaks a rule of its second depth', () => {
  it.each([
    { broken: 'a skewed front', stored: SKEWED_BOX, change: { endDepth: 1690 } },
    { broken: 'a skewed front', stored: SKEWED_BOX, change: { headHeight: 2200 } },
    { broken: 'a flat corner', stored: FLAT_CANTED_BAY, change: { endDepth: 390 } },
    { broken: 'a shallow side', stored: SHALLOW_BOX, change: { endDepth: 120 } },
  ])('with $broken takes the change $change', ({ stored, change }) => {
    const { project, dispatcher } = dispatcherWith(stored)

    dispatcher.dispatch(setBay(GROUND_FLOOR_ID, 'bay-1', change))

    expect(groundBays(project)?.[0]).toEqual({ ...stored, ...change })
  })

  it.each([
    {
      broken: 'a skewed front',
      stored: SKEWED_BOX,
      change: { endDepth: 1750 },
      rule: 'bay/front',
      message: FRONT_TOO_SKEWED,
    },
    {
      broken: 'a flat corner',
      stored: FLAT_CANTED_BAY,
      change: { endDepth: 410 },
      rule: 'bay/front',
      message: FRONT_CORNER_TOO_FLAT,
    },
    {
      broken: 'a shallow side',
      stored: SHALLOW_BOX,
      change: { endDepth: 90 },
      rule: 'bay/depth',
      message: BAY_MESSAGES.rightSideTooShallow,
    },
  ])('with $broken may not break it further', ({ stored, change, rule, message }) => {
    const { project, dispatcher } = dispatcherWith(stored)
    const before = structuredClone(project)

    const rejection = refusalOf(dispatcher, setBay(GROUND_FLOOR_ID, 'bay-1', change))

    expect(rejection.rule).toBe(rule)
    expectMessage(rejection, message)
    expect(project).toEqual(before)
  })
})

/** The end depth that puts the front of the box 600 deep at 30 degrees to the wall. */
const END_DEPTH_AT_30_DEGREES = 600 + 1800 * Math.tan(Math.PI / 6)

// A depth solve stops within DERIVED_COORDINATE_GRID_MM, so a solved depth can be off by that much.
describe('a bay at a limit but for the rounding of a computed depth', () => {
  const equalDepths = {
    sideAngle: 15,
    width: 4000,
    depth: 300,
    endDepth: 300 + DERIVED_COORDINATE_GRID_MM,
  }

  it.each([
    { limit: 'the least turn at a front corner', bay: southBay(equalDepths) },
    { limit: 'the least depth at the end side', bay: box(150, 150 - DERIVED_COORDINATE_GRID_MM) },
    { limit: 'the least depth at the start side', bay: box(150 - DERIVED_COORDINATE_GRID_MM, 150) },
    {
      limit: 'the greatest front angle',
      bay: box(600, END_DEPTH_AT_30_DEGREES + DERIVED_COORDINATE_GRID_MM),
    },
  ])('is accepted at $limit', ({ bay }) => {
    expect(refusal(bay)).toBeUndefined()
  })
})

describe('a stored bay with one side already too shallow', () => {
  it.each([
    { good: 'start', depth: 600, endDepth: 100, change: { depth: 120 } },
    { good: 'end', depth: 100, endDepth: 600, change: { endDepth: 120 } },
  ])('may not make the $good side too shallow as well', ({ depth, endDepth, change }) => {
    const stored = sampleBoxBay({ depth, endDepth, facets: [] })
    const { project, dispatcher } = dispatcherWith(stored)
    const before = structuredClone(project)

    const rejection = refusalOf(dispatcher, setBay(GROUND_FLOOR_ID, 'bay-1', change))

    expect(rejection.rule).toBe('bay/depth')
    expectMessage(rejection, BAY_MESSAGES.depthTooSmall)
    expect(project).toEqual(before)
  })
})
