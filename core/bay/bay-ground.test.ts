import { describe, expect, it } from 'vitest'
import type { Bay } from '../model/bay'
import type { Point, Wall } from '../model/types'
import { effectiveWallThickness } from '../scene/construction-profile'
import { bayGrounds } from './bay-ground'
import {
  SAMPLE_BAY_OUTER_CORNERS,
  expectRing,
  houseFloor,
  houseWalls,
  southBay,
} from './bay-house-test-support'
import { sampleBoxBay } from './bay-test-support'

/** The house walls are 150 thick, so the inner face of the south wall is at y = 75. */
const INNER_FACE_Y_MM = 75

const TURN_RADIANS = Math.PI / 6

/** The place turned by 30 degrees about the south west corner of the house. */
function turned({ x, y }: Point): Point {
  const [cos, sin] = [Math.cos(TURN_RADIANS), Math.sin(TURN_RADIANS)]
  return { x: x * cos - y * sin, y: x * sin + y * cos }
}

/** A box bay 2400 wide and 600 deep on the outside of a wall of the house. */
function boxBay(overrides: Partial<Bay> = {}): Bay {
  return sampleBoxBay({ side: 'negative', width: 2400, depth: 600, ...overrides })
}

function rectangle(southWest: Point, northEast: Point): Point[] {
  return [
    southWest,
    { x: northEast.x, y: southWest.y },
    northEast,
    { x: southWest.x, y: northEast.y },
  ]
}

function onlyGroundOf(bays: readonly Bay[], walls: Wall[] = houseWalls()): readonly Point[] {
  const grounds = bayGrounds(houseFloor(bays, { walls }))
  const [ground] = grounds
  if (ground === undefined || grounds.length !== 1) {
    throw new Error(`expected one ground, got ${grounds.length}`)
  }
  return ground
}

interface BoxCase {
  box: string
  thickness: number
  overrides?: Partial<Bay>
  southWest: Point
  northEast: Point
}

describe('bayGrounds', () => {
  it('runs counterclockwise from the inner face of the host wall to the outer faces', () => {
    const [atWest, , , atEast] = SAMPLE_BAY_OUTER_CORNERS

    const ground = onlyGroundOf([southBay()])

    expectRing(ground, [
      ...SAMPLE_BAY_OUTER_CORNERS,
      { x: atEast!.x, y: INNER_FACE_Y_MM },
      { x: atWest!.x, y: INNER_FACE_Y_MM },
    ])
  })

  it.each<BoxCase>([
    {
      box: 'walls of 150 mm',
      thickness: 150,
      southWest: { x: 2725, y: -675 },
      northEast: { x: 5275, y: 75 },
    },
    {
      box: 'walls of 300 mm',
      thickness: 300,
      southWest: { x: 2650, y: -750 },
      northEast: { x: 5350, y: 150 },
    },
    {
      box: 'a wall thickness of its own',
      thickness: 150,
      overrides: { wallThickness: 100 },
      southWest: { x: 2750, y: -650 },
      northEast: { x: 5250, y: 75 },
    },
    {
      box: 'the north wall as host',
      thickness: 150,
      overrides: { hostWallId: 'north' },
      southWest: { x: 2725, y: 5925 },
      northEast: { x: 5275, y: 6675 },
    },
  ])(
    'is the rectangle of a box bay with $box',
    ({ thickness, overrides, southWest, northEast }) => {
      const walls = houseWalls().map((wall) => ({ ...wall, thickness }))

      expectRing(onlyGroundOf([boxBay(overrides)], walls), rectangle(southWest, northEast))
    },
  )

  it('takes the thickness of a host wall from its construction profile', () => {
    const walls = houseWalls().map(
      (wall): Wall => ({
        ...wall,
        constructionProfile: 'solid-masonry-brick',
      }),
    )
    const half = effectiveWallThickness(walls[0]!) / 2

    const ground = onlyGroundOf([boxBay()], walls)

    const southWest = { x: 2800 - half, y: -600 - half }
    expectRing(ground, rectangle(southWest, { x: 5200 + half, y: half }))
  })

  it('runs outward from the positive side of a wall of a house drawn clockwise', () => {
    const walls = houseWalls().map((wall) => ({ ...wall, start: wall.end, end: wall.start }))

    const ground = onlyGroundOf([boxBay({ side: 'positive' })], walls)

    expectRing(ground, rectangle({ x: 2725, y: -675 }, { x: 5275, y: 75 }))
  })

  it('follows a canted bay with two side angles on a turned house', () => {
    const walls = houseWalls().map((wall) => ({
      ...wall,
      start: turned(wall.start),
      end: turned(wall.end),
    }))
    const [atWest, atWestFront] = SAMPLE_BAY_OUTER_CORNERS
    // By hand, for a side at 60 degrees that meets the south wall at x = 5200.
    const eastAtFront = { x: 4896.8911, y: -675 }
    const eastAtWall = { x: 5243.3013, y: -75 }

    const ground = onlyGroundOf([southBay({ endSideAngle: 60 })], walls)

    const eastInner = { x: eastAtWall.x, y: INNER_FACE_Y_MM }
    const westInner = { x: atWest!.x, y: INNER_FACE_Y_MM }
    const unturned = [atWest!, atWestFront!, eastAtFront, eastAtWall, eastInner, westInner]
    expectRing(ground, unturned.map(turned))
  })

  it('gives one ground for each bay', () => {
    const bays = [boxBay({ id: 'west-bay', position: 2000 }), boxBay({ position: 6000 })]

    const grounds = bayGrounds(houseFloor(bays))

    expect(grounds).toHaveLength(2)
    expectRing(grounds[0]!, rectangle({ x: 725, y: -675 }, { x: 3275, y: 75 }))
    expectRing(grounds[1]!, rectangle({ x: 4725, y: -675 }, { x: 7275, y: 75 }))
  })

  it.each<[string, readonly Bay[]]>([
    ['has no bay', []],
    ['has only a bay that is set aside', [southBay({ depth: 0 })]],
  ])('gives no ground when the floor %s', (_, bays) => {
    expect(bayGrounds(houseFloor(bays))).toEqual([])
  })
})
