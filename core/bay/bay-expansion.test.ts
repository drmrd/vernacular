import { describe, expect, it } from 'vitest'
import type { Bay } from '../model/bay'
import { createOpening } from '../model/factories'
import type { Floor, Opening, Point, Wall } from '../model/types'
import { expandBays, wallsWithFacets } from './bay-expansion'
import { HOUSE_WALL_THICKNESS_MM, houseFloor, houseWall, southBay } from './bay-house-test-support'
import { sampleBoxBay } from './bay-test-support'

/** The house with one changed south wall and these bays. */
function floorWithSouthWall(changes: Partial<Wall>, bays: readonly Bay[]): Floor {
  const floor = houseFloor(bays)
  return {
    ...floor,
    walls: floor.walls.map((wall) => (wall.id === 'south' ? { ...wall, ...changes } : wall)),
  }
}

/** The house with a south wall of this length and the sample bay, 2400 wide, at this position. */
function shortenedTo(lengthMm: number, position = 4000) {
  const south = houseWall('south', { x: 0, y: 0 }, { x: lengthMm, y: 0 })
  return expandBays(floorWithSouthWall(south, [southBay({ position })]))
}

function near(x: number, y: number): Point {
  return { x: expect.closeTo(x) as number, y: expect.closeTo(y) as number }
}

describe('expandBays', () => {
  it('gives a wall for each facet of a bay, hosted on the wall of the bay', () => {
    const { walls } = expandBays(houseFloor([southBay()]))

    const host = { hostWallId: 'south', bayId: 'bay-1', thickness: HOUSE_WALL_THICKNESS_MM }
    expect(walls).toEqual([
      { ...host, id: 'bay:bay-1:facet:0', start: near(2800, 0), end: near(3400, -600) },
      { ...host, id: 'bay:bay-1:facet:1', start: near(3400, -600), end: near(4600, -600) },
      { ...host, id: 'bay:bay-1:facet:2', start: near(4600, -600), end: near(5200, 0) },
    ])
  })

  it('gives the open stretch of the host wall in millimeters from its start', () => {
    const { openStretches, setAsideBayIds } = expandBays(houseFloor([southBay()]))

    expect([...openStretches]).toEqual([['south', [{ from: 2800, to: 5200 }]]])
    expect(setAsideBayIds).toEqual([])
  })

  it('gives the open stretch the head height of a bay that has one', () => {
    const { openStretches } = expandBays(houseFloor([southBay({ headHeight: 2200 })]))

    expect(openStretches.get('south')).toEqual([{ from: 2800, to: 5200, headHeight: 2200 }])
  })

  it('lists the stretches of two bays on one wall together, and those of another wall apart', () => {
    const { walls, openStretches } = expandBays(
      houseFloor([
        southBay({ id: 'west-bay', position: 2000 }),
        southBay({ id: 'east-bay', position: 6000 }),
        sampleBoxBay({ id: 'side-bay', hostWallId: 'east', side: 'negative', position: 3000 }),
      ]),
    )

    expect(openStretches.get('south')).toEqual([
      { from: 800, to: 3200 },
      { from: 4800, to: 7200 },
    ])
    expect(openStretches.get('east')).toEqual([{ from: 2100, to: 3900 }])
    expect(walls.map(({ bayId }) => bayId)).toEqual([
      ...Array<string>(3).fill('west-bay'),
      ...Array<string>(3).fill('east-bay'),
      ...Array<string>(3).fill('side-bay'),
    ])
  })

  it('gives the facets the construction profile of the host wall', () => {
    const { walls } = expandBays(
      floorWithSouthWall({ constructionProfile: 'solid-masonry-brick' }, [southBay()]),
    )

    expect(walls.map(({ constructionProfile }) => constructionProfile)).toEqual(
      Array<string>(3).fill('solid-masonry-brick'),
    )
  })

  it('gives the facets the wall thickness of the bay when it has its own', () => {
    const { walls } = expandBays(houseFloor([southBay({ wallThickness: 100 })]))

    expect(walls.map(({ thickness }) => thickness)).toEqual([100, 100, 100])
  })

  it('leaves the construction profile off the facets of a bay with a wall thickness of its own', () => {
    const { walls } = expandBays(
      floorWithSouthWall({ constructionProfile: 'solid-masonry-brick' }, [
        southBay({ wallThickness: 100 }),
      ]),
    )

    const facets = walls.map(({ thickness, constructionProfile }) => [
      thickness,
      constructionProfile,
    ])
    expect(facets).toEqual(Array(3).fill([100, undefined]))
  })
})

describe('expandBays on a wall that changed after the bay was placed', () => {
  // The bay is 2400 wide and keeps a wall thickness of 150 free at each end of its wall.
  it('slides a bay back onto a wall whose end came nearer', () => {
    const { openStretches, setAsideBayIds } = shortenedTo(5000)

    expect(openStretches.get('south')).toEqual([{ from: 2450, to: 4850 }])
    expect(setAsideBayIds).toEqual([])
  })

  it('slides a bay away from the start of its wall', () => {
    expect(shortenedTo(8000, 900).openStretches.get('south')).toEqual([{ from: 150, to: 2550 }])
  })

  it('keeps a bay on a wall that just holds it', () => {
    expect(shortenedTo(2700).openStretches.get('south')).toEqual([{ from: 150, to: 2550 }])
  })

  it('sets aside a bay whose wall is too short for it, and gives nothing else for it', () => {
    const { walls, windows, openStretches, setAsideBayIds } = shortenedTo(2600)

    expect(setAsideBayIds).toEqual(['bay-1'])
    expect(walls).toEqual([])
    expect(windows).toEqual([])
    expect(openStretches.size).toBe(0)
  })

  it.each<[string, Partial<Bay>]>([
    ['whose sides leave no front', { depth: 1200 }],
    ['with no depth', { depth: 0 }],
    ['whose wall is not on the floor', { hostWallId: 'gone' }],
  ])('sets aside a bay %s and keeps the other bay', (_, changes) => {
    const broken = southBay({ id: 'broken', position: 2000, ...changes })
    const sound = southBay({ id: 'sound', position: 6000 })

    const { walls, openStretches, setAsideBayIds } = expandBays(houseFloor([broken, sound]))

    expect(setAsideBayIds).toEqual(['broken'])
    expect([...openStretches]).toEqual([['south', [{ from: 4800, to: 7200 }]]])
    expect(walls.map(({ bayId }) => bayId)).toEqual(['sound', 'sound', 'sound'])
  })
})

describe('expandBays when a bay slides onto what stands on its wall', () => {
  const SHORT_SOUTH = houseWall('south', { x: 0, y: 0 }, { x: 5000, y: 0 })
  // The west bay stands from 300 to 2700. The east bay slides back to 2450 to 4850.
  const westBay = southBay({ id: 'west-bay', position: 1500 })
  const eastBay = southBay({ id: 'east-bay', position: 6000 })

  function doorFrom(start: number, end: number): Opening {
    return createOpening({
      id: 'door-1',
      type: 'door',
      hostWallId: 'south',
      position: (start + end) / 2,
      width: end - start,
    })
  }

  it.each([
    {
      label: 'when that one slid',
      bays: [westBay, eastBay],
      setAside: 'east-bay',
      stretch: { from: 300, to: 2700 },
    },
    {
      label: 'when the earlier one slid',
      bays: [eastBay, westBay],
      setAside: 'west-bay',
      stretch: { from: 2450, to: 4850 },
    },
  ])('sets aside the later of two bays in the record $label', ({ bays, setAside, stretch }) => {
    const { walls, openStretches, setAsideBayIds } = expandBays(
      floorWithSouthWall(SHORT_SOUTH, bays),
    )

    expect(setAsideBayIds).toEqual([setAside])
    expect(openStretches.get('south')).toEqual([stretch])
    expect(walls).toHaveLength(3)
  })

  it('sets aside a bay that slides onto an opening', () => {
    const floor = {
      ...floorWithSouthWall(SHORT_SOUTH, [eastBay]),
      openings: [doorFrom(1800, 2700)],
    }

    const { walls, openStretches, setAsideBayIds } = expandBays(floor)

    expect(setAsideBayIds).toEqual(['east-bay'])
    expect(openStretches.size).toBe(0)
    expect(walls).toEqual([])
  })

  it('keeps a bay that slides until it touches an opening', () => {
    const floor = {
      ...floorWithSouthWall(SHORT_SOUTH, [eastBay]),
      openings: [doorFrom(1550, 2450)],
    }

    const { openStretches, setAsideBayIds } = expandBays(floor)

    expect(setAsideBayIds).toEqual([])
    expect(openStretches.get('south')).toEqual([{ from: 2450, to: 4850 }])
  })
})

describe('expandBays with no bay', () => {
  it('gives one shared empty result for every floor', () => {
    const empty = expandBays(houseFloor())

    expect(empty).toMatchObject({ walls: [], windows: [], setAsideBayIds: [] })
    expect(empty.openStretches.size).toBe(0)
    expect(expandBays(houseFloor([], { bays: [] }))).toBe(empty)
  })
})

describe('wallsWithFacets', () => {
  it.each<[string, readonly Bay[]]>([
    ['has no bay', []],
    ['has one bay, which is set aside', [southBay({ depth: 0 })]],
  ])('gives the walls of the floor itself when the floor %s', (_, bays) => {
    const floor = houseFloor(bays)

    expect(wallsWithFacets(floor)).toBe(floor.walls)
  })

  it('gives the drawn walls and then the facets of a bay', () => {
    const ids = wallsWithFacets(houseFloor([southBay()])).map(({ id }) => id)

    expect(ids).toEqual([
      ...['south', 'east', 'north', 'west'],
      ...[0, 1, 2].map((facet) => `bay:bay-1:facet:${facet}`),
    ])
  })
})
