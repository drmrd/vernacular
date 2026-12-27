import { describe, expect, it } from 'vitest'
import {
  HOUSE_FLOOR_ID,
  houseFloor,
  houseWithUpperFloor,
  southBay,
} from '../bay/bay-house-test-support'
import { bayGrounds } from '../bay/bay-ground'
import { sampleBoxBay, sampleBowBay } from '../bay/bay-test-support'
import { addBay, moveBay, setBayFacetWindows } from '../commands/handlers/bay-commands'
import { removeElements } from '../commands/handlers/element-commands'
import { pointInPolygon, polygonArea } from '../geometry/polygon'
import type { Floor, Point } from '../model/types'
import { effectiveWallThickness } from './construction-profile'
import {
  AREA_LESS_THE_BAY_MM2,
  ceilingParts,
  deckParts,
  expectClearOfTheRoom,
  expectConvexAndApart,
  overlapArea,
  porchedHouse,
  totalArea,
  type PorchSpan,
} from './porch-around-a-bay-test-support'

const AREA_WITHIN_MM2 = 10
/** 8000 by 2325: the porch from the outer face of the south wall to 2400 south of its centerline. */
const WHOLE_AREA_MM2 = 18_600_000
const WHOLE_SOUTH: PorchSpan = { west: 0, east: 8000, near: -75 }
/** An L against the outer faces of the south and west walls, 2325 deep along both. */
const AROUND_THE_SOUTH_WEST: Point[] = [
  { x: -2400, y: -2400 },
  { x: 8000, y: -2400 },
  { x: 8000, y: -75 },
  { x: -75, y: -75 },
  { x: -75, y: 3000 },
  { x: -2400, y: 3000 },
]
/** 10400 by 2325 south of the south wall, and 2325 by 3075 west of the west wall. */
const L_AREA_MM2 = 31_329_375
const BAY_OUTSIDE_THE_WALL_MM2 = WHOLE_AREA_MM2 - AREA_LESS_THE_BAY_MM2

function expectOnePartOf(parts: ReturnType<typeof deckParts>, areaMm2: number): void {
  expect(parts).toHaveLength(1)
  expect(Math.abs(polygonArea(parts[0]!) - areaMm2)).toBeLessThan(AREA_WITHIN_MM2)
}

function expectAreaOf(parts: ReturnType<typeof deckParts>, areaMm2: number): void {
  expect(Math.abs(totalArea(parts) - areaMm2)).toBeLessThan(AREA_WITHIN_MM2)
}

/** The house whose south wall is thicker, by its construction profile. */
function masonrySouthWall(): Floor {
  const floor = houseFloor([southBay()])
  const walls = floor.walls.map((wall) =>
    wall.id === 'south' ? { ...wall, constructionProfile: 'solid-masonry-brick' as const } : wall,
  )
  return { ...floor, walls }
}

const BAY_SHAPES: [string, Floor][] = [
  ['a box bay', houseFloor([sampleBoxBay({ side: 'negative', width: 2400, depth: 600 })])],
  [
    'a bow of nine facets',
    houseFloor([sampleBowBay({ side: 'negative', segments: 9, width: 3600, depth: 900 })]),
  ],
  ['a canted bay on a masonry wall', masonrySouthWall()],
  ['a bay with a wall thickness of its own', houseFloor([southBay({ wallThickness: 100 })])],
]

describe('the ceiling of a porch around a bay window', () => {
  it('covers the porch less the ground of the bay, in convex parts that do not overlap', () => {
    const { porchNode } = porchedHouse({ floor: houseFloor([southBay()]) })

    const parts = ceilingParts(porchNode())

    expectAreaOf(parts, AREA_LESS_THE_BAY_MM2)
    expectConvexAndApart(parts)
  })

  it('leaves out every place inside the room and covers the rest of the porch', () => {
    const floor = houseFloor([southBay()])

    const { porchNode } = porchedHouse({ floor })

    expectClearOfTheRoom(ceilingParts(porchNode()), floor, WHOLE_SOUTH)
  })

  it.each(BAY_SHAPES)('stops at the outside of %s', (_, floor) => {
    const south = floor.walls[0]!
    const span = { ...WHOLE_SOUTH, near: -effectiveWallThickness(south) / 2 }

    const { porchNode } = porchedHouse({ floor, span })

    const parts = ceilingParts(porchNode())
    expectClearOfTheRoom(parts, floor, span)
    expectConvexAndApart(parts)
  })

  it.each<[number, number]>([
    [2600, 2700],
    [2700.0005, 2700],
    [2800, 3000],
  ])('stops at the bay with a plate at %d under walls %d high', (plateHeight, height) => {
    const floor = houseFloor([southBay()], { defaultCeilingHeight: height })

    const { porchNode } = porchedHouse({ floor, changes: { plateHeight } })

    expectAreaOf(ceilingParts(porchNode()), AREA_LESS_THE_BAY_MM2)
  })

  it.each([2700.01, 2800])('passes over the bay with a plate at %d, above the walls', (plate) => {
    const floor = houseFloor([southBay()])

    const { porchNode } = porchedHouse({ floor, changes: { plateHeight: plate } })

    expectOnePartOf(ceilingParts(porchNode()), WHOLE_AREA_MM2)
  })

  it.each([50, 0])(
    'keeps the outlines, the deck edge, and the porch area with a deck %d mm below the floor',
    (deckDrop) => {
      const changes = { deckDrop }
      const without = porchedHouse({ floor: houseFloor(), changes }).porchNode()

      const node = porchedHouse({ floor: houseFloor([southBay()]), changes }).porchNode()

      expect(node.ceiling?.outline).toEqual(without.ceiling?.outline)
      expect(node.deck?.outline).toEqual(without.deck?.outline)
      expect(node.deck?.edge).toEqual(without.deck?.edge)
      expect(node.area).toBe(without.area)
    },
  )
})

/** The solid deck is a little smaller than the porch outline, so it is compared with this one. */
function deckPartsWithoutBay(deckDrop: number) {
  return deckParts(porchedHouse({ floor: houseFloor(), changes: { deckDrop } }).porchNode())
}

/**
 * What the sample bay takes out of a deck level with the floor: the 1,117,279 outside the south
 * wall, and 10 by 2462.13 where the deck laps into the wall across the mouth of the bay.
 */
const BAY_IN_A_LEVEL_DECK_MM2 = 1_141_901

describe('the deck of a porch around a bay window', () => {
  it.each([50, 0.01])('passes under the bay when it lies %d mm below the floor', (deckDrop) => {
    const floor = houseFloor([southBay()])

    const { porchNode } = porchedHouse({ floor, changes: { deckDrop } })

    expect(deckParts(porchNode())).toEqual(deckPartsWithoutBay(deckDrop))
  })

  it.each([0, 0.0005])('stops at the bay when it lies %d mm below the floor', (deckDrop) => {
    const floor = houseFloor([southBay()])

    const { porchNode } = porchedHouse({ floor, changes: { deckDrop } })

    const parts = deckParts(porchNode())
    expectAreaOf(parts, totalArea(deckPartsWithoutBay(deckDrop)) - BAY_IN_A_LEVEL_DECK_MM2)
    expectClearOfTheRoom(parts, floor, WHOLE_SOUTH)
    expectConvexAndApart(parts)
  })

  it('laps into the wall beside the bay and not across its mouth when level with the floor', () => {
    const floor = houseFloor([southBay()])

    const { porchNode } = porchedHouse({ floor, changes: { deckDrop: 0 } })

    const parts = deckParts(porchNode())
    const holds = (place: Point) => parts.some((part) => pointInPolygon(place, part))
    expect(holds({ x: 4000, y: -70 })).toBe(false)
    expect(holds({ x: 1000, y: -70 })).toBe(true)
  })
})

describe('a porch beside or among bay windows', () => {
  it('leaves out only the half of a bay that it covers', () => {
    const span = { ...WHOLE_SOUTH, west: 4000 }

    const { porchNode } = porchedHouse({ floor: houseFloor([southBay()]), span })

    expectAreaOf(ceilingParts(porchNode()), 8_741_360)
  })

  it('leaves out both of two bays under it', () => {
    const bays = [southBay({ id: 'west-bay', position: 2000 }), southBay({ position: 6000 })]
    const floor = houseFloor(bays)

    const { porchNode } = porchedHouse({ floor })

    const parts = ceilingParts(porchNode())
    expectAreaOf(parts, 16_365_442)
    expectClearOfTheRoom(parts, floor, WHOLE_SOUTH)
  })

  it.each<[string, Floor, PorchSpan]>([
    ['a bay beside it', houseFloor([southBay()]), { ...WHOLE_SOUTH, east: 2000 }],
    ['a bay that is set aside', houseFloor([southBay({ depth: 0 })]), WHOLE_SOUTH],
  ])('keeps its ceiling in one part with %s', (_, floor, span) => {
    const { porchNode } = porchedHouse({ floor, span })

    expectOnePartOf(ceilingParts(porchNode()), (span.east - span.west) * 2325)
  })

  it('keeps its ceiling in one part with a bay on the floor above', () => {
    const upperBay = southBay({ hostWallId: 'upper-south' })
    const above = houseWithUpperFloor([upperBay]).floors[1]!

    const { porchNode } = porchedHouse({ floor: houseFloor(), above })

    expect(bayGrounds(above)).toHaveLength(1)
    expectOnePartOf(ceilingParts(porchNode()), WHOLE_AREA_MM2)
  })

  it('cuts a bay out of both parts of an L-shaped porch that it lies across', () => {
    const floor = houseFloor([southBay({ position: 6400 })])
    const ground = [...bayGrounds(floor)[0]!]
    const around = { corners: AROUND_THE_SOUTH_WEST }
    const whole = ceilingParts(porchedHouse({ floor: houseFloor(), ...around }).porchNode())

    const parts = ceilingParts(porchedHouse({ floor, ...around }).porchNode())

    expect(whole.filter((part) => overlapArea(part, ground) > AREA_WITHIN_MM2)).toHaveLength(2)
    expectConvexAndApart(parts)
    expectAreaOf(parts, L_AREA_MM2 - BAY_OUTSIDE_THE_WALL_MM2)
  })
})

describe('the porch node beside a bay window', () => {
  const WEST_HALF: PorchSpan = { ...WHOLE_SOUTH, east: 4000 }
  const WEST_HALF_AREA_MM2 = 9_300_000

  it('follows the bay along its wall', () => {
    const { project, dispatcher, porchNode } = porchedHouse({ floor: houseFloor([southBay()]) })
    const before = porchNode()

    dispatcher.dispatch(moveBay(HOUSE_FLOOR_ID, 'bay-1', 3000))

    const after = porchNode()
    expect(after).not.toBe(before)
    expectClearOfTheRoom(ceilingParts(after), project.floors[0]!, WHOLE_SOUTH)
  })

  it.each([
    ['moves out from under it', moveBay(HOUSE_FLOOR_ID, 'bay-1', 6500)],
    ['is removed', removeElements([{ kind: 'bay', id: 'bay-1' }])],
  ])('gives the ground back when the bay %s', (_, command) => {
    const floor = houseFloor([southBay()])
    const { dispatcher, porchNode } = porchedHouse({ floor, span: WEST_HALF })
    const before = porchNode()

    dispatcher.dispatch(command)

    expect(totalArea(ceilingParts(before))).toBeLessThan(WEST_HALF_AREA_MM2 - AREA_WITHIN_MM2)
    expectOnePartOf(ceilingParts(porchNode()), WEST_HALF_AREA_MM2)
  })

  it('leaves out the ground of a bay that is added under it', () => {
    const { dispatcher, porchNode } = porchedHouse({ floor: houseFloor() })
    expectOnePartOf(ceilingParts(porchNode()), WHOLE_AREA_MM2)

    dispatcher.dispatch(addBay(HOUSE_FLOOR_ID, southBay()))

    expectAreaOf(ceilingParts(porchNode()), AREA_LESS_THE_BAY_MM2)
  })

  it('stays the same node when a window of a facet changes', () => {
    const { dispatcher, porchNode } = porchedHouse({ floor: houseFloor([southBay()]) })
    const before = porchNode()
    const window = { type: 'double-hung-window', height: 1200, sillHeight: 700 }

    dispatcher.dispatch(setBayFacetWindows(HOUSE_FLOOR_ID, 'bay-1', [{ facet: 1, window }]))

    expect(porchNode()).toBe(before)
  })

  it('stays the same node when a bay is added away from it', () => {
    const { dispatcher, porchNode } = porchedHouse({ floor: houseFloor([southBay()]) })
    const before = porchNode()

    dispatcher.dispatch(addBay(HOUSE_FLOOR_ID, southBay({ id: 'north', hostWallId: 'north' })))

    expect(porchNode()).toBe(before)
  })
})
