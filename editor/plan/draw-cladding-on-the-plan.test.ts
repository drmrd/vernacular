import { describe, expect, it } from 'vitest'
import {
  SAMPLE_BAY_OUTER_CORNERS,
  houseFloor,
  houseWall,
  houseWalls,
  southBay,
} from '../../core/bay/bay-house-test-support'
import { roomRecord } from '../../core/scene/outdoor-faces-test-support'
import { exteriorRegionRef } from '../../core'
import {
  FINISHES,
  HALF_WALL_MM,
  INDOORS,
  MID,
  OUTDOORS,
  REACH_MM,
  finishesAt,
  onEveryWall,
  planOf,
  roomSide,
  storyCladding,
  stripsIn,
  withWalls,
} from './cladding-on-the-plan-test-support'
import { sorted } from './face-strip-test-support'

describe('the cladding of a house on the plan', () => {
  it('runs along the outside of each wall and nowhere indoors', () => {
    const plan = planOf(houseFloor(), [storyCladding(FINISHES.stucco)])

    expect(finishesAt(plan, OUTDOORS)).toEqual(onEveryWall('stucco'))
    expect(finishesAt(plan, INDOORS)).toEqual(onEveryWall())
    expect(stripsIn(plan, FINISHES.stucco)).toHaveLength(4)
  })

  it('leaves the paint of the room on the inner sides', () => {
    const inner = houseWalls().map(({ id }) => roomSide(id))

    const plan = planOf(houseFloor(), [storyCladding(FINISHES.stucco), ...inner])

    expect(finishesAt(plan, OUTDOORS)).toEqual(onEveryWall('stucco'))
    expect(finishesAt(plan, INDOORS)).toEqual(onEveryWall('paint'))
  })

  it('gives way to the cladding of a wall of its own', () => {
    const plan = planOf(houseFloor(), [
      storyCladding(FINISHES.stucco),
      [exteriorRegionRef('south', 'right'), FINISHES.clapboard],
    ])

    expect(finishesAt(plan, OUTDOORS)).toEqual({
      ...onEveryWall('stucco'),
      south: ['clapboard'],
    })
  })

  it('shows the first color of a pattern', () => {
    const plan = planOf(houseFloor(), [storyCladding(FINISHES.pattern)])

    expect(finishesAt(plan, OUTDOORS)).toEqual(onEveryWall('pattern'))
  })
})

describe('the cladding where walls meet', () => {
  it('covers both sides of a wall only where it runs past the corner of its room', () => {
    const past = houseWall('south', { x: 0, y: 0 }, { x: 10_000, y: 0 })
    const floor = houseFloor([], { walls: [past, ...houseWalls().slice(1)] })

    const plan = planOf(floor, [storyCladding(FINISHES.stucco), roomSide('south')])

    expect(
      finishesAt(plan, {
        besideTheRoom: { x: 4000, y: MID },
        pastTheCorner: { x: 9000, y: MID },
        front: { x: 9000, y: -MID },
      }),
    ).toEqual({ besideTheRoom: ['paint'], pastTheCorner: ['stucco'], front: ['stucco'] })
  })

  it('runs on past a partition that meets the wall from inside', () => {
    const partition = houseWall('partition', { x: 3000, y: 0 }, { x: 3000, y: 2000 })
    // Just inside the outer edge of the strip, where a notch would show first.
    const y = -(HALF_WALL_MM + REACH_MM - 1)

    const plan = planOf(withWalls(partition), [storyCladding(FINISHES.stucco)])

    expect(finishesAt(plan, { before: { x: 2999, y }, after: { x: 3001, y } })).toEqual({
      before: ['stucco'],
      after: ['stucco'],
    })
  })

  it('takes neither side of a partition or a stub inside a room', () => {
    const partition = houseWall('partition', { x: 3000, y: 0 }, { x: 3000, y: 6000 })
    const stub = houseWall('stub', { x: 8000, y: 3000 }, { x: 7000, y: 3000 })

    const plan = planOf(withWalls(partition, stub), [storyCladding(FINISHES.stucco)])

    const places = {
      partitionWest: { x: 3000 - MID, y: 4000 },
      partitionEast: { x: 3000 + MID, y: 4000 },
      stubSouth: { x: 7500, y: 3000 - MID },
      stubNorth: { x: 7500, y: 3000 + MID },
      front: { x: 1500, y: -MID },
    }
    expect(finishesAt(plan, places)).toEqual({
      partitionWest: [],
      partitionEast: [],
      stubSouth: [],
      stubNorth: [],
      front: ['stucco'],
    })
  })
})

describe('the cladding of walls with no room beside them', () => {
  it('covers the side of a courtyard and both sides of its walls', () => {
    const northEast = { x: 8000, y: 9000 }
    const northWest = { x: 0, y: 9000 }
    const floor = withWalls(
      houseWall('yard-east', { x: 8000, y: 6000 }, northEast),
      houseWall('yard-north', northEast, northWest),
      houseWall('yard-west', northWest, { x: 0, y: 6000 }),
    )
    const yard = roomRecord(['north', 'yard-east', 'yard-north', 'yard-west'], {
      purpose: 'courtyard',
    })

    const plan = planOf(floor, [storyCladding(FINISHES.stucco)], [yard])

    const places = {
      houseInTheRoom: INDOORS.north,
      houseInTheYard: OUTDOORS.north,
      yardInside: { x: 8000 - MID, y: 7500 },
      yardOutside: { x: 8000 + MID, y: 7500 },
    }
    expect(finishesAt(plan, places)).toEqual({
      houseInTheRoom: [],
      houseInTheYard: ['stucco'],
      yardInside: ['stucco'],
      yardOutside: ['stucco'],
    })
  })

  it('covers both sides of a garden wall', () => {
    const garden = houseWall('garden', { x: 1000, y: 9000 }, { x: 5000, y: 9000 })

    const plan = planOf(withWalls(garden), [storyCladding(FINISHES.stucco)])

    expect(
      finishesAt(plan, { south: { x: 3000, y: 9000 - MID }, north: { x: 3000, y: 9000 + MID } }),
    ).toEqual({ south: ['stucco'], north: ['stucco'] })
  })
})

/** How far out from the face line of a facet the middle of its strip lies, along x or y. */
const SLANT_MM = MID * Math.SQRT1_2

describe('the cladding of a house with a bay', () => {
  // Blank facets: a window as wide as these leave room for would open the middle of each strip.
  const clad = () =>
    planOf(houseFloor([southBay({ facets: [{}, {}, {}] })]), [storyCladding(FINISHES.stucco)])

  it('covers the outside of each facet and stops across the opening of the bay', () => {
    const places = {
      west: { x: 3100 - SLANT_MM, y: -300 - SLANT_MM },
      front: { x: 4000, y: -600 - MID },
      east: { x: 4900 + SLANT_MM, y: -300 - SLANT_MM },
      inTheWestFacet: { x: 3100 + SLANT_MM, y: -300 + SLANT_MM },
      inTheFrontFacet: { x: 4000, y: -600 + MID },
      acrossTheBay: { x: 4000, y: -MID },
      wallWestOfTheBay: { x: 1000, y: -MID },
      wallEastOfTheBay: { x: 7000, y: -MID },
    }

    expect(finishesAt(clad(), places)).toEqual({
      west: ['stucco'],
      front: ['stucco'],
      east: ['stucco'],
      inTheWestFacet: [],
      inTheFrontFacet: [],
      acrossTheBay: [],
      wallWestOfTheBay: ['stucco'],
      wallEastOfTheBay: ['stucco'],
    })
  })

  it('miters the strip of the wall on each side with the facet beside it', () => {
    const face = -HALF_WALL_MM
    const edge = face - REACH_MM
    const corner = SAMPLE_BAY_OUTER_CORNERS[0]!
    // The line at the reach of the strip beside the west facet, where it meets the one of the wall.
    const miterX = 2800 - (HALF_WALL_MM + REACH_MM) * (Math.SQRT2 - 1)
    const west = [{ x: face, y: face }, corner, { x: miterX, y: edge }, { x: edge, y: edge }]
    const east = west.map(({ x, y }) => ({ x: 8000 - x, y }))

    const besideTheSouthWall = stripsIn(clad(), FINISHES.stucco).filter((strip) =>
      strip.every(({ y }) => y < face + 1 && y > edge - 1),
    )

    expect(sorted(besideTheSouthWall)).toEqual(sorted([west, east]))
  })
})

describe('the cladding of walls on one line that overlap', () => {
  it('is found by where a run lies along the whole of its wall', () => {
    const walls = [
      houseWall('first', { x: 3000, y: 0 }, { x: 5000, y: 0 }),
      houseWall('later', { x: 8000, y: 0 }, { x: 0, y: 0 }),
      ...houseWalls().slice(1),
      houseWall('neighbor-west', { x: 0, y: 0 }, { x: 0, y: -3000 }),
      houseWall('neighbor-south', { x: 0, y: -3000 }, { x: 3000, y: -3000 }),
      houseWall('neighbor-east', { x: 3000, y: -3000 }, { x: 3000, y: 0 }),
    ]

    const plan = planOf(houseFloor([], { walls }), [
      storyCladding(FINISHES.stucco),
      [exteriorRegionRef('later', 'left'), FINISHES.clapboard],
      [exteriorRegionRef('first', 'right'), FINISHES.stone],
      [{ kind: 'wall-face', wallId: 'later', side: 'left' }, FINISHES.paint],
    ])

    expect(
      finishesAt(plan, {
        openRun: { x: 6500, y: -MID },
        firstWall: { x: 4000, y: -MID },
        besideTheNeighbor: { x: 1500, y: -MID },
      }),
    ).toEqual({ openRun: ['clapboard'], firstWall: ['stone'], besideTheNeighbor: ['paint'] })
  })
})
