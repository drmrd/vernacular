import { describe, expect, it } from 'vitest'
import { addRoofs } from '../commands/handlers/roof-commands'
import {
  GROUND_FLOOR_ID,
  projectWithRoofs,
  roofDispatcher,
} from '../commands/handlers/roof-commands-test-support'
import { OUTLINE_TOLERANCE_MM, SUPPORTED_EXTENT_MM } from '../geometry/tolerance'
import { checkedRoof, deriveRooms, roofFormOf } from '../index'
import { createWall } from '../model/factories'
import type { Roof } from '../model/roof'
import type { Point } from '../model/types'
import { coverStoryRoofs, type RoofStartingValues } from './cover-story'
import { SAMPLE_OVERHANG_MM, SAMPLE_PITCH } from './roof-samples-test-support'

const VALUES: RoofStartingValues = { pitch: SAMPLE_PITCH, overhang: SAMPLE_OVERHANG_MM }

const SAMPLE_RECTANGLE: Point[] = [
  { x: 0, y: 0 },
  { x: 10000, y: 0 },
  { x: 10000, y: 6000 },
  { x: 0, y: 6000 },
]

// Hand-made samples that share a 114 mm strip. Real outer polygons meet at the
// centerline and never overlap; this only checks that the hull ignores such a strip.
const WEST_ROOM_WITH_STRIP: Point[] = rectangle({ x: 0, y: 0 }, { x: 5057, y: 6000 })
const EAST_ROOM_WITH_STRIP: Point[] = rectangle({ x: 4943, y: 0 }, { x: 10000, y: 6000 })

function rectangle(southWest: Point, northEast: Point): Point[] {
  return [
    southWest,
    { x: northEast.x, y: southWest.y },
    northEast,
    { x: southWest.x, y: northEast.y },
  ]
}

function cornersOf(roof: Roof): Point[] {
  return roof.outline.map((edge) => edge.start)
}

/** What a roof is, apart from its ids and which corner its outline starts at. */
function shapeOf(roof: Roof) {
  const corners = cornersOf(roof)
  const first = corners.reduce(
    (best, corner, index) =>
      corner.x < (corners[best]?.x ?? Infinity) ||
      (corner.x === corners[best]?.x && corner.y < (corners[best]?.y ?? Infinity))
        ? index
        : best,
    0,
  )
  const turned = (items: readonly unknown[]) => [...items.slice(first), ...items.slice(0, first)]
  return {
    corners: turned(corners),
    kinds: turned(roof.outline.map((edge) => edge.kind)),
    pitch: roof.pitch,
    overhang: roof.overhang,
    rakeOverhang: roof.rakeOverhang,
  }
}

function onlyRoof(outerPolygons: readonly (readonly Point[])[]): Roof {
  const roofs = coverStoryRoofs(outerPolygons, VALUES)
  expect(roofs).toHaveLength(1)
  return roofs[0] as Roof
}

describe('coverStoryRoofs', () => {
  it('covers one rectangular room with a counterclockwise hip roof of the given pitch and overhang', () => {
    const roof = onlyRoof([SAMPLE_RECTANGLE])

    expect(shapeOf(roof)).toEqual({
      corners: SAMPLE_RECTANGLE,
      kinds: ['eave', 'eave', 'eave', 'eave'],
      pitch: SAMPLE_PITCH,
      overhang: SAMPLE_OVERHANG_MM,
      rakeOverhang: SAMPLE_OVERHANG_MM,
    })
    expect('plateHeight' in roof).toBe(false)
    expect(checkedRoof(roof)).toEqual(roof)
    expect(roofFormOf(roof.outline)).toBe('hip')
  })

  it('covers two side-by-side rooms that share a strip with the one roof that covers the rectangle', () => {
    const roof = onlyRoof([WEST_ROOM_WITH_STRIP, EAST_ROOM_WITH_STRIP])

    expect(shapeOf(roof)).toEqual(shapeOf(onlyRoof([SAMPLE_RECTANGLE])))
  })

  it('gives the same roof for a clockwise polygon', () => {
    const roof = onlyRoof([[...SAMPLE_RECTANGLE].reverse()])

    expect(shapeOf(roof)).toEqual(shapeOf(onlyRoof([SAMPLE_RECTANGLE])))
  })

  it('gives the same roof for a polygon with an extra corner on one side', () => {
    const [southWest, southEast, northEast, northWest] = SAMPLE_RECTANGLE as [
      Point,
      Point,
      Point,
      Point,
    ]
    const withExtraCorner = [southWest, { x: 5000, y: 0 }, southEast, northEast, northWest]

    const roof = onlyRoof([withExtraCorner])

    expect(shapeOf(roof)).toEqual(shapeOf(onlyRoof([SAMPLE_RECTANGLE])))
  })

  it('covers two rooms that form an L with two roofs, the larger first', () => {
    const lengthRoom = rectangle({ x: 0, y: 0 }, { x: 10000, y: 3000 })
    const wingRoom = rectangle({ x: 0, y: 3000 }, { x: 4000, y: 6000 })

    const roofs = coverStoryRoofs([lengthRoom, wingRoom], VALUES)

    expect(roofs).toHaveLength(2)
    expect(shapeOf(roofs[0] as Roof).corners).toEqual(
      rectangle({ x: 0, y: 0 }, { x: 10000, y: 3000 }),
    )
    expect(shapeOf(roofs[1] as Roof).corners).toEqual(
      rectangle({ x: 0, y: 0 }, { x: 4000, y: 6000 }),
    )
    for (const roof of roofs) {
      expect(checkedRoof(roof)).toEqual(roof)
    }
  })

  it('covers a ring of rooms around a courtyard with one roof for each bar and none over the court', () => {
    const ring = [
      rectangle({ x: 0, y: 0 }, { x: 10000, y: 3000 }),
      rectangle({ x: 0, y: 7000 }, { x: 10000, y: 10000 }),
      rectangle({ x: 0, y: 0 }, { x: 3000, y: 10000 }),
      rectangle({ x: 7000, y: 0 }, { x: 10000, y: 10000 }),
    ]

    const roofs = coverStoryRoofs(ring, VALUES)

    const outlines = roofs.map((roof) => shapeOf(roof).corners)
    expect(outlines).toHaveLength(4)
    expect(outlines).toEqual(expect.arrayContaining(ring))
    for (const roof of roofs) {
      expect(roofFormOf(roof.outline)).toBe('hip')
      expect(roof.outline.map((edge) => edge.kind)).toEqual(['eave', 'eave', 'eave', 'eave'])
      expect(checkedRoof(roof)).toEqual(roof)
    }
  })

  it('covers a courtyard that a room which is not convex encloses with one roof for each bar', () => {
    const cShapedRoom: Point[] = [
      { x: 0, y: 0 },
      { x: 10000, y: 0 },
      { x: 10000, y: 10000 },
      { x: 0, y: 10000 },
      { x: 0, y: 7000 },
      { x: 7000, y: 7000 },
      { x: 7000, y: 3000 },
      { x: 0, y: 3000 },
    ]
    const mouthRoom = rectangle({ x: 0, y: 3000 }, { x: 1000, y: 7000 })
    const bars = [
      rectangle({ x: 0, y: 0 }, { x: 10000, y: 3000 }),
      rectangle({ x: 0, y: 7000 }, { x: 10000, y: 10000 }),
      rectangle({ x: 0, y: 0 }, { x: 1000, y: 10000 }),
      rectangle({ x: 7000, y: 0 }, { x: 10000, y: 10000 }),
    ]

    const roofs = coverStoryRoofs([cShapedRoom, mouthRoom], VALUES)

    const outlines = roofs.map((roof) => shapeOf(roof).corners)
    expect(outlines).toHaveLength(4)
    expect(outlines).toEqual(expect.arrayContaining(bars))
    for (const roof of roofs) {
      expect(roofFormOf(roof.outline)).toBe('hip')
      expect(roof.outline.map((edge) => edge.kind)).toEqual(['eave', 'eave', 'eave', 'eave'])
      expect(checkedRoof(roof)).toEqual(roof)
    }
  })

  it('gives no roof for two rooms with a gap along one side of their hull', () => {
    const westRoom = rectangle({ x: 0, y: 0 }, { x: 4000, y: 6000 })
    const eastRoom = rectangle({ x: 6000, y: 0 }, { x: 10000, y: 6000 })

    expect(coverStoryRoofs([westRoom, eastRoom], VALUES)).toEqual([])
  })

  it('covers two rooms whose gap equals the outline tolerance', () => {
    const westRoom = rectangle({ x: 0, y: 0 }, { x: 4000, y: 6000 })
    const eastRoom = rectangle({ x: 4000 + OUTLINE_TOLERANCE_MM, y: 0 }, { x: 10000, y: 6000 })

    const roof = onlyRoof([westRoom, eastRoom])

    expect(shapeOf(roof)).toEqual(shapeOf(onlyRoof([SAMPLE_RECTANGLE])))
  })

  it('covers a room and a sliver whose south walls stop short of the hull corner by the outline tolerance', () => {
    const mainRoom = rectangle({ x: 0, y: 0 }, { x: 10000 - OUTLINE_TOLERANCE_MM, y: 6000 })
    const sliver: Point[] = [
      { x: 10000 - OUTLINE_TOLERANCE_MM, y: 6000 },
      { x: 10000, y: 0 },
      { x: 10000, y: 6000 },
    ]

    const roof = onlyRoof([mainRoom, sliver])

    expect(shapeOf(roof)).toEqual(shapeOf(onlyRoof([SAMPLE_RECTANGLE])))
  })
})

describe('coverStoryRoofs hull corners and acceptance', () => {
  it.each([0.5, 0.01])(
    'covers two rooms whose top walls are %s mm out of line with a roof that has no hidden corner',
    (offset) => {
      const westRoom = WEST_ROOM_WITH_STRIP
      const eastRoom = rectangle({ x: 4943, y: 0 }, { x: 10000, y: 6000 + offset })

      const roof = onlyRoof([westRoom, eastRoom])

      expect(cornersOf(roof)).toEqual(
        expect.arrayContaining([
          { x: 0, y: 0 },
          { x: 10000, y: 0 },
          { x: 10000, y: 6000 + offset },
          { x: 0, y: 6000 },
        ]),
      )
      expect(roof.outline).toHaveLength(4)
      expect(checkedRoof(roof)).toEqual(roof)
    },
  )

  it('covers a room with one corner cut by a chamfer shorter than the outline tolerance as a four-corner roof', () => {
    const chamfered: Point[] = [
      { x: 0.5, y: 0 },
      { x: 10000, y: 0 },
      { x: 10000, y: 6000 },
      { x: 0, y: 6000 },
      { x: 0, y: 0.5 },
    ]

    const roof = onlyRoof([chamfered])

    expect(roof.outline).toHaveLength(4)
    expect(checkedRoof(roof)).toEqual(roof)
  })

  it('covers a room with two adjacent bottom corners 0.6 mm out of line as an accepted four-corner roof', () => {
    const bumped: Point[] = [
      { x: 0, y: 0 },
      { x: 3000, y: 0.6 },
      { x: 7000, y: 0.6 },
      { x: 10000, y: 0 },
      { x: 10000, y: 6000 },
      { x: 0, y: 6000 },
    ]

    const roof = onlyRoof([bumped])

    expect(roof.outline).toHaveLength(4)
    expect(checkedRoof(roof)).toEqual(roof)
  })

  it('gives no roof for a room 0.5 mm deep, which is a sliver', () => {
    const sliver = rectangle({ x: 0, y: 0 }, { x: 10000, y: 0.5 })

    expect(coverStoryRoofs([sliver], VALUES)).toEqual([])
  })

  it('gives no roof for a story beyond the supported extent, which no roof may cover', () => {
    const beyondExtent = rectangle({ x: 0, y: 0 }, { x: SUPPORTED_EXTENT_MM + 1000, y: 6000 })

    expect(coverStoryRoofs([beyondExtent], VALUES)).toEqual([])
  })

  it('covers the rooms that deriveRooms finds around a shared wall with one roof that is accepted', () => {
    const walls = [
      createWall({ x: 0, y: 0 }, { x: 4000, y: 0 }, { thickness: 200 }),
      createWall({ x: 4000, y: 0 }, { x: 8000, y: 0 }, { thickness: 200 }),
      createWall({ x: 8000, y: 0 }, { x: 8000, y: 3000 }, { thickness: 200 }),
      createWall({ x: 8000, y: 3000 }, { x: 4000, y: 3000 }, { thickness: 200 }),
      createWall({ x: 4000, y: 3000 }, { x: 0, y: 3000 }, { thickness: 200 }),
      createWall({ x: 0, y: 3000 }, { x: 0, y: 0 }, { thickness: 200 }),
      createWall({ x: 4000, y: 0 }, { x: 4000, y: 3000 }, { thickness: 200 }),
    ]

    const roof = onlyRoof(deriveRooms(walls).map((room) => room.outerPolygon))

    expect(roof.outline).toHaveLength(4)
    expect(checkedRoof(roof)).toEqual(roof)
  })

  it('gives no roof for two rooms whose top walls are 50 mm out of line, which leaves a hull side no wall lies on', () => {
    const westRoom = WEST_ROOM_WITH_STRIP
    const eastRoom = rectangle({ x: 4943, y: 0 }, { x: 10000, y: 6050 })

    expect(coverStoryRoofs([westRoom, eastRoom], VALUES)).toEqual([])
  })

  it('covers rooms whose wall lies the outline tolerance inside the hull side', () => {
    const westRoom = rectangle({ x: 0, y: 0 }, { x: 3000, y: 6000 })
    const middleRoom = rectangle({ x: 3000, y: OUTLINE_TOLERANCE_MM }, { x: 7000, y: 6000 })
    const eastRoom = rectangle({ x: 7000, y: 0 }, { x: 10000, y: 6000 })

    const roof = onlyRoof([westRoom, middleRoom, eastRoom])

    expect(shapeOf(roof)).toEqual(shapeOf(onlyRoof([SAMPLE_RECTANGLE])))
  })

  it('gives no roof for a story with no rooms', () => {
    expect(coverStoryRoofs([], VALUES)).toEqual([])
  })

  it('gives each call new roof ids, and each edge of a roof its own id', () => {
    const first = onlyRoof([SAMPLE_RECTANGLE])
    const second = onlyRoof([SAMPLE_RECTANGLE])

    expect(first.id).not.toBe(second.id)
    expect(new Set(first.outline.map((edge) => edge.id)).size).toBe(first.outline.length)
  })

  it('gives a roof that one add roofs command puts on the floor and one undo takes away', () => {
    const project = projectWithRoofs()
    const dispatcher = roofDispatcher(project)
    const roofs = coverStoryRoofs([SAMPLE_RECTANGLE], VALUES)

    dispatcher.dispatch(addRoofs(GROUND_FLOOR_ID, roofs))
    expect(project.floors[0]?.roofs).toEqual(roofs)

    dispatcher.undo()
    expect('roofs' in (project.floors[0] ?? {})).toBe(false)
  })
})
