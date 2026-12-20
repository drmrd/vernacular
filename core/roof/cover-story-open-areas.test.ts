import { describe, expect, it } from 'vitest'
import { OUTLINE_TOLERANCE_MM } from '../geometry/tolerance'
import { checkedRoof, roofFormOf, type OpenRoomArea } from '../index'
import type { Roof } from '../model/roof'
import type { Point } from '../model/types'
import { coverStoryRoofs, storyCover, type RoofStartingValues } from './cover-story'
import { rectangle, SAMPLE_OVERHANG_MM, SAMPLE_PITCH, shapeOf } from './roof-samples-test-support'

const VALUES: RoofStartingValues = { pitch: SAMPLE_PITCH, overhang: SAMPLE_OVERHANG_MM }

const RING_ROOM = rectangle({ x: -100, y: -100 }, { x: 12100, y: 12100 })
const COURT_OUTER = rectangle({ x: 3900, y: 3900 }, { x: 8100, y: 8100 })
const COURT_CLEAR = rectangle({ x: 4100, y: 4100 }, { x: 7900, y: 7900 })

const COURT: OpenRoomArea = { outerPolygon: COURT_OUTER, clearPolygon: COURT_CLEAR }

const RING_BARS = [
  rectangle({ x: -100, y: -100 }, { x: 12100, y: 4100 }),
  rectangle({ x: -100, y: 7900 }, { x: 12100, y: 12100 }),
  rectangle({ x: -100, y: -100 }, { x: 4100, y: 12100 }),
  rectangle({ x: 7900, y: -100 }, { x: 12100, y: 12100 }),
]

function roofsOf(cover: ReturnType<typeof storyCover>): Roof[] {
  if (!('roofs' in cover)) throw new Error(`expected roofs, got ${cover.refusal}`)
  return cover.roofs
}

describe('storyCover with open areas', () => {
  it('covers a ring room around a walled court with one hip body for each bar and none over the court', () => {
    const roofs = roofsOf(storyCover([RING_ROOM], VALUES, [COURT]))

    expect(roofs).toHaveLength(4)
    expect(roofs.map((roof) => shapeOf(roof).corners)).toEqual(expect.arrayContaining(RING_BARS))
    for (const roof of roofs) {
      expect(roofFormOf(roof.outline)).toBe('hip')
      expect(roof.outline.every((edge) => edge.kind === 'eave')).toBe(true)
      expect(checkedRoof(roof)).toEqual(roof)
    }
  })

  it('covers the same four bars when the court is given in clockwise order', () => {
    const clockwiseCourt = [...COURT_CLEAR].reverse()

    const roofs = roofsOf(
      storyCover([RING_ROOM], VALUES, [
        { outerPolygon: COURT_OUTER, clearPolygon: clockwiseCourt },
      ]),
    )

    expect(roofs).toHaveLength(4)
    expect(roofs.map((roof) => shapeOf(roof).corners)).toEqual(expect.arrayContaining(RING_BARS))
  })

  it('gives the bodies of storyCover from coverStoryRoofs for the same open areas', () => {
    const fromCover = roofsOf(storyCover([RING_ROOM], VALUES, [COURT]))
    const fromRoofs = coverStoryRoofs([RING_ROOM], VALUES, [COURT])

    expect(fromRoofs).toHaveLength(4)
    expect(fromRoofs.map(shapeOf)).toEqual(fromCover.map(shapeOf))
  })

  it('covers a story with a slanted side with one body when the only open area is a degenerate face', () => {
    const chamfered: Point[] = [
      { x: 0, y: 0 },
      { x: 10000, y: 0 },
      { x: 10000, y: 4000 },
      { x: 8000, y: 6000 },
      { x: 0, y: 6000 },
    ]
    const sliver = rectangle({ x: 2000, y: 2000 }, { x: 2000 + OUTLINE_TOLERANCE_MM / 2, y: 4000 })
    const sliverRoom = rectangle({ x: 1900, y: 1900 }, { x: 2100, y: 4100 })
    const withoutAreas = roofsOf(storyCover([chamfered], VALUES))

    const withSliver = roofsOf(
      storyCover([chamfered], VALUES, [{ outerPolygon: sliverRoom, clearPolygon: sliver }]),
    )
    const withNone = roofsOf(storyCover([chamfered], VALUES, []))

    expect(withoutAreas).toHaveLength(1)
    expect(withSliver.map(shapeOf)).toEqual(withoutAreas.map(shapeOf))
    expect(withNone.map(shapeOf)).toEqual(withoutAreas.map(shapeOf))
  })

  it('refuses a story whose open area has a slanted side as having a slanted side', () => {
    const slanted: Point[] = [
      { x: 4100, y: 4100 },
      { x: 7900, y: 4100 },
      { x: 7900, y: 7900 },
      { x: 5000, y: 7900 },
    ]

    expect(
      storyCover([RING_ROOM], VALUES, [{ outerPolygon: COURT_OUTER, clearPolygon: slanted }]),
    ).toEqual({ refusal: 'slanted-side' })
  })

  it('refuses a connector room narrower than the minimum side that no wider body covers', () => {
    const rooms = [
      rectangle({ x: 0, y: 0 }, { x: 5000, y: 5000 }),
      rectangle({ x: 8000, y: 0 }, { x: 13000, y: 5000 }),
      rectangle({ x: 5000, y: 2000 }, { x: 8000, y: 2200 }),
    ]

    expect(storyCover(rooms, VALUES)).toEqual({ refusal: 'short-side' })
  })

  it('keeps a narrow body that the wider bodies cover, for two rooms offset along a shared wall', () => {
    const roomA: Point[] = [
      { x: -100, y: -100 },
      { x: 5100, y: -100 },
      { x: 5100, y: 2000 },
      { x: 5000, y: 2000 },
      { x: 5000, y: 4100 },
      { x: -100, y: 4100 },
    ]
    const roomB: Point[] = [
      { x: 4900, y: 4000 },
      { x: 5000, y: 4000 },
      { x: 5000, y: 1900 },
      { x: 10100, y: 1900 },
      { x: 10100, y: 6100 },
      { x: 4900, y: 6100 },
    ]

    const roofs = roofsOf(storyCover([roomA, roomB], VALUES))

    expect(roofs).toHaveLength(4)
    expect(roofs.map((roof) => shapeOf(roof).corners)).toContainEqual(
      rectangle({ x: 4900, y: -100 }, { x: 5100, y: 6100 }),
    )
  })
})

describe('storyCover with a court on the edge of the story', () => {
  describe('walled by strips of one width', () => {
    const house = rectangle({ x: -100, y: -100 }, { x: 8100, y: 6100 })
    const yard = rectangle({ x: -100, y: 5900 }, { x: 8100, y: 10100 })
    const courtWithStrips = (width: number): OpenRoomArea => ({
      outerPolygon: yard,
      clearPolygon: rectangle({ x: -100 + width, y: 6100 }, { x: 8100 - width, y: 10100 - width }),
    })

    it.each([299, 300, 600])(
      'covers the house with one hip body that stops at the yard when the strips are %i mm wide',
      (width) => {
        const roofs = roofsOf(storyCover([house], VALUES, [courtWithStrips(width)]))

        expect(roofs.map((roof) => shapeOf(roof).corners)).toEqual([house])
        expect(roofs[0]!.outline.every((edge) => edge.kind === 'eave')).toBe(true)
      },
    )

    it('gives no rooms when every room is open', () => {
      expect(storyCover([], VALUES, [courtWithStrips(300)])).toEqual({ refusal: 'no-rooms' })
    })
  })

  describe('held on three sides by wings of the house and closed by one garden wall', () => {
    const southWing = rectangle({ x: -100, y: -100 }, { x: 10100, y: 2100 })
    const westWing = rectangle({ x: -100, y: -100 }, { x: 2100, y: 8100 })
    const eastWing = rectangle({ x: 7900, y: -100 }, { x: 10100, y: 8100 })
    const court: OpenRoomArea = {
      outerPolygon: rectangle({ x: 1900, y: 1900 }, { x: 8100, y: 8100 }),
      clearPolygon: rectangle({ x: 2100, y: 2100 }, { x: 7900, y: 7900 }),
    }
    const gardenWall = { low: { x: 2100, y: 7900 }, high: { x: 7900, y: 8100 } }

    it('covers the three wings with one hip body each and leaves the garden wall bare', () => {
      const roofs = roofsOf(storyCover([southWing, westWing, eastWing], VALUES, [court]))

      expect(roofs).toHaveLength(3)
      expect(roofs.map((roof) => shapeOf(roof).corners)).toEqual(
        expect.arrayContaining([southWing, westWing, eastWing]),
      )
      for (const roof of roofs) {
        for (const corner of shapeOf(roof).corners) {
          const insideWall =
            corner.x > gardenWall.low.x &&
            corner.x < gardenWall.high.x &&
            corner.y > gardenWall.low.y
          expect(insideWall).toBe(false)
          expect(corner.y).toBeLessThanOrEqual(gardenWall.high.y)
        }
      }
    })
  })
})
