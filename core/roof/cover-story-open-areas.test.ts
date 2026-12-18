import { describe, expect, it } from 'vitest'
import { OUTLINE_TOLERANCE_MM } from '../geometry/tolerance'
import { checkedRoof, roofFormOf } from '../index'
import type { Roof } from '../model/roof'
import type { Point } from '../model/types'
import { coverStoryRoofs, storyCover, type RoofStartingValues } from './cover-story'
import { SAMPLE_OVERHANG_MM, SAMPLE_PITCH } from './roof-samples-test-support'

const VALUES: RoofStartingValues = { pitch: SAMPLE_PITCH, overhang: SAMPLE_OVERHANG_MM }

function rectangle(southWest: Point, northEast: Point): Point[] {
  return [
    southWest,
    { x: northEast.x, y: southWest.y },
    northEast,
    { x: southWest.x, y: northEast.y },
  ]
}

const RING_ROOM = rectangle({ x: -100, y: -100 }, { x: 12100, y: 12100 })
const COURT_OUTER = rectangle({ x: 3900, y: 3900 }, { x: 8100, y: 8100 })
const COURT_CLEAR = rectangle({ x: 4100, y: 4100 }, { x: 7900, y: 7900 })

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

function roofsOf(cover: ReturnType<typeof storyCover>): Roof[] {
  if (!('roofs' in cover)) throw new Error(`expected roofs, got ${cover.refusal}`)
  return cover.roofs
}

function isStrictlyInside(point: Point, box: readonly Point[]): boolean {
  const xs = box.map((corner) => corner.x)
  const ys = box.map((corner) => corner.y)
  return (
    point.x > Math.min(...xs) &&
    point.x < Math.max(...xs) &&
    point.y > Math.min(...ys) &&
    point.y < Math.max(...ys)
  )
}

describe('storyCover with open areas', () => {
  it('covers a ring room around a walled court with one hip body for each bar and none over the court', () => {
    const roofs = roofsOf(storyCover([RING_ROOM, COURT_OUTER], VALUES, [COURT_CLEAR]))

    expect(roofs).toHaveLength(4)
    const bars = [
      rectangle({ x: -100, y: -100 }, { x: 12100, y: 4100 }),
      rectangle({ x: -100, y: 7900 }, { x: 12100, y: 12100 }),
      rectangle({ x: -100, y: -100 }, { x: 4100, y: 12100 }),
      rectangle({ x: 7900, y: -100 }, { x: 12100, y: 12100 }),
    ]
    const roofCorners = roofs.map((roof) => shapeOf(roof).corners)
    expect(roofCorners).toEqual(expect.arrayContaining(bars))
    for (const roof of roofs) {
      expect(roofFormOf(roof.outline)).toBe('hip')
      expect(roof.outline.every((edge) => edge.kind === 'eave')).toBe(true)
      expect(checkedRoof(roof)).toEqual(roof)
      expect(cornersOf(roof).some((corner) => isStrictlyInside(corner, COURT_CLEAR))).toBe(false)
    }
  })

  it('gives the bodies of storyCover from coverStoryRoofs for the same open areas', () => {
    const fromCover = roofsOf(storyCover([RING_ROOM, COURT_OUTER], VALUES, [COURT_CLEAR]))
    const fromRoofs = coverStoryRoofs([RING_ROOM, COURT_OUTER], VALUES, [COURT_CLEAR])

    expect(fromRoofs).toHaveLength(4)
    expect(fromRoofs.map(shapeOf)).toEqual(fromCover.map(shapeOf))
  })

  it('covers the hull with one body when the only open area is a degenerate face', () => {
    const sliver = rectangle({ x: 6000, y: 6000 }, { x: 6000 + OUTLINE_TOLERANCE_MM / 2, y: 9000 })
    const withoutAreas = roofsOf(storyCover([RING_ROOM, COURT_OUTER], VALUES))

    const withSliver = roofsOf(storyCover([RING_ROOM, COURT_OUTER], VALUES, [sliver]))
    const withNone = roofsOf(storyCover([RING_ROOM, COURT_OUTER], VALUES, []))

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

    expect(storyCover([RING_ROOM, COURT_OUTER], VALUES, [slanted])).toEqual({
      refusal: 'slanted-side',
    })
  })

  it('refuses a court on the edge of the story as having a short side', () => {
    const house = rectangle({ x: -100, y: -100 }, { x: 8100, y: 6100 })
    const yard = rectangle({ x: -100, y: 5900 }, { x: 8100, y: 10100 })
    const yardClear = rectangle({ x: 100, y: 6100 }, { x: 7900, y: 9900 })

    expect(storyCover([house, yard], VALUES, [yardClear])).toEqual({ refusal: 'short-side' })
  })

  it('covers two rooms offset along a shared wall with four bodies', () => {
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

    expect(roofsOf(storyCover([roomA, roomB], VALUES))).toHaveLength(4)
  })
})
