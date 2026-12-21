import { describe, expect, it } from 'vitest'
import { createFloor, createOpening } from '../model/factories'
import type { Floor, Point } from '../model/types'
import { BAY_MESSAGES } from './bay-messages'
import { houseFloor, houseWall, houseWalls, southBay } from './bay-house-test-support'
import { createBay } from './create-bay'
import { placeBay } from './place-bay'

const NEW_ID = 'new-bay'
const WALL_THICKNESS_MM = 150
const CANTED_WIDTH_MM = 2400

/** The floor of the house with a partition across it, so rooms stand on both sides of that wall. */
function houseWithPartition(): Floor {
  const partition = houseWall('partition', { x: 0, y: 3000 }, { x: 8000, y: 3000 })
  return houseFloor([], { walls: [...houseWalls(), partition] })
}

/** The bay that `createBay` makes for a place, which is what a press there must add. */
function bayAt(hostWallId: string, position: number, side: 'positive' | 'negative') {
  return createBay({ id: NEW_ID, hostWallId, position, side })
}

function place(
  floor: Floor,
  point: Point,
  options: { type?: string; preset?: string; flipped?: boolean } = {},
) {
  return placeBay(floor, point, { id: NEW_ID, ...options })
}

describe('the bay that a point places on the nearest wall', () => {
  it('stands on the outside of the wall nearest the point, where the point lies along that wall', () => {
    expect(place(houseFloor(), { x: 3000, y: -400 })).toEqual({
      bay: bayAt('south', 3000, 'negative'),
    })
  })

  it('stays on the outside of an outer wall when the point is inside the house', () => {
    expect(place(houseFloor(), { x: 3000, y: 400 })).toEqual({
      bay: bayAt('south', 3000, 'negative'),
    })
  })

  it('measures the place from the start of the wall, which for the north wall is its east end', () => {
    expect(place(houseFloor(), { x: 2000, y: 6300 })).toEqual({
      bay: bayAt('north', 6000, 'negative'),
    })
  })

  it('takes the wall that lies nearer when two walls are within reach', () => {
    expect(place(houseFloor(), { x: 7700, y: 2000 })).toEqual({
      bay: bayAt('east', 2000, 'negative'),
    })
  })

  it('takes the type and the preset that it is given', () => {
    const placement = place(
      houseFloor(),
      { x: 4000, y: -300 },
      { type: 'box-bay', preset: 'on-brackets' },
    )

    expect(placement).toEqual({
      bay: createBay({
        id: NEW_ID,
        hostWallId: 'south',
        position: 4000,
        side: 'negative',
        type: 'box-bay',
        preset: 'on-brackets',
      }),
    })
  })
})

describe('the side of a bay on a wall with a room on both sides or on neither', () => {
  it('is the side of the point, on a partition between two rooms', () => {
    const floor = houseWithPartition()

    expect(place(floor, { x: 2500, y: 3300 })).toEqual({
      bay: bayAt('partition', 2500, 'positive'),
    })
    expect(place(floor, { x: 2500, y: 2700 })).toEqual({
      bay: bayAt('partition', 2500, 'negative'),
    })
  })

  it('is the side of the point, on a wall that has no room beside it', () => {
    const lone = createFloor('Ground', {
      id: 'ground',
      walls: [houseWall('lone', { x: 0, y: 0 }, { x: 8000, y: 0 })],
    })

    expect(place(lone, { x: 4000, y: 500 })).toEqual({ bay: bayAt('lone', 4000, 'positive') })
    expect(place(lone, { x: 4000, y: -500 })).toEqual({ bay: bayAt('lone', 4000, 'negative') })
  })
})

describe('the bay that a point places when it is flipped', () => {
  it('takes the other side of the wall than the usual one, on an outer wall', () => {
    expect(place(houseFloor(), { x: 3000, y: -400 }, { flipped: true })).toEqual({
      bay: bayAt('south', 3000, 'positive'),
    })
  })

  it('takes the other side than the side of the point, on a partition between two rooms', () => {
    const floor = houseWithPartition()

    expect(place(floor, { x: 2500, y: 3300 }, { flipped: true })).toEqual({
      bay: bayAt('partition', 2500, 'negative'),
    })
  })

  it('is slid along the wall to keep clear of its end, on the side that it was flipped to', () => {
    const reach = CANTED_WIDTH_MM / 2 + WALL_THICKNESS_MM

    expect(place(houseFloor(), { x: 600, y: -100 }, { flipped: true })).toEqual({
      bay: bayAt('south', reach, 'positive'),
    })
  })
})

describe('the place of a bay near the end of its wall', () => {
  const reach = CANTED_WIDTH_MM / 2 + WALL_THICKNESS_MM

  it('slides along the wall until the bay keeps one wall thickness from the start', () => {
    expect(place(houseFloor(), { x: 600, y: -100 })).toEqual({
      bay: bayAt('south', reach, 'negative'),
    })
  })

  it('slides along the wall until the bay keeps one wall thickness from the end', () => {
    expect(place(houseFloor(), { x: 7500, y: -100 })).toEqual({
      bay: bayAt('south', 8000 - reach, 'negative'),
    })
  })
})

describe('a place where a rule refuses the bay', () => {
  it('gives the bay that a press would add and the message of the rule, across an opening', () => {
    const door = createOpening({
      id: 'door',
      type: 'door',
      hostWallId: 'south',
      position: 4000,
      width: 900,
    })
    const floor = houseFloor([], { openings: [door] })

    expect(place(floor, { x: 4000, y: -300 })).toEqual({
      bay: bayAt('south', 4000, 'negative'),
      refusal: BAY_MESSAGES.acrossAnOpening,
    })
  })

  it('gives the message of the rule across another bay', () => {
    const floor = houseFloor([southBay({ id: 'standing', position: 4000 })])

    expect(place(floor, { x: 5000, y: -300 })).toEqual({
      bay: bayAt('south', 5000, 'negative'),
      refusal: BAY_MESSAGES.acrossAnotherBay,
    })
  })

  it('gives the message that the bay does not lie on a wall too short to hold it', () => {
    const shortWall = createFloor('Ground', {
      id: 'ground',
      walls: [houseWall('short', { x: 0, y: 0 }, { x: 2000, y: 0 })],
    })

    expect(place(shortWall, { x: 1000, y: -300 })).toMatchObject({
      refusal: BAY_MESSAGES.notOnTheWall,
    })
  })

  it('gives no message where the bay is allowed', () => {
    expect(place(houseFloor(), { x: 4000, y: -300 })).not.toHaveProperty('refusal')
  })
})

describe('a floor with no wall to host a bay', () => {
  it('gives only the reason that no wall is there', () => {
    expect(place(createFloor('Ground', { id: 'ground' }), { x: 0, y: 0 })).toEqual({
      refusal: 'no-wall',
    })
  })
})
