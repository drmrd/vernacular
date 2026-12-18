import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { snapToOutlines } from './outline-snap'
import { LENGTH_TOLERANCE_MM } from './tolerance'

const TOLERANCE_MM = 50
const WIDTH_MM = 8000
const DEPTH_MM = 6000
const TURN_RADIANS = Math.PI / 6

function at(x: number, y: number): Point {
  return { x, y }
}

function rectangle(corner: Point, size: Point): Point[] {
  const { x: left, y: bottom } = corner
  const right = left + size.x
  const top = bottom + size.y
  return [at(left, bottom), at(right, bottom), at(right, top), at(left, top)]
}

const HOUSE = rectangle(at(0, 0), at(WIDTH_MM, DEPTH_MM))
const ANNEX = rectangle(at(8030, 0), at(1970, DEPTH_MM))

function turned(point: Point): Point {
  const cos = Math.cos(TURN_RADIANS)
  const sin = Math.sin(TURN_RADIANS)
  return at(point.x * cos - point.y * sin, point.x * sin + point.y * cos)
}

function expectPointNear(actual: Point | undefined, expected: Point): void {
  expect(actual?.x).toBeCloseTo(expected.x, 6)
  expect(actual?.y).toBeCloseTo(expected.y, 6)
}

describe('snapToOutlines', () => {
  it('snaps a point just outside the middle of a side onto that side, along the side', () => {
    expect(snapToOutlines(at(4000, -40), [HOUSE], TOLERANCE_MM)).toEqual({
      point: at(4000, 0),
      along: at(1, 0),
      kind: 'side',
    })
  })

  it('snaps a point just inside a side onto that side', () => {
    expect(snapToOutlines(at(WIDTH_MM - 40, 3000), [HOUSE], TOLERANCE_MM)).toEqual({
      point: at(WIDTH_MM, 3000),
      along: at(0, 1),
      kind: 'side',
    })
  })

  it('snaps a point near a corner onto the exact corner as a new object, along the side that leaves it', () => {
    const snap = snapToOutlines(at(-20, 10), [HOUSE], TOLERANCE_MM)

    expect(snap).toEqual({ point: at(0, 0), along: at(1, 0), kind: 'corner' })
    expect(snap?.point).not.toBe(HOUSE[0])
  })

  it('leaves each corner along the next side of the outline, wrapping from the last corner to the first', () => {
    expect(snapToOutlines(at(WIDTH_MM + 10, 10), [HOUSE], TOLERANCE_MM)?.along).toEqual(at(0, 1))
    expect(snapToOutlines(at(WIDTH_MM, DEPTH_MM + 10), [HOUSE], TOLERANCE_MM)?.along).toEqual(
      at(-1, 0),
    )
    expect(snapToOutlines(at(10, DEPTH_MM - 10), [HOUSE], TOLERANCE_MM)).toEqual({
      point: at(0, DEPTH_MM),
      along: at(0, -1),
      kind: 'corner',
    })
  })

  it('does not change the outline it snaps to', () => {
    const outline = rectangle(at(0, 0), at(WIDTH_MM, DEPTH_MM))

    snapToOutlines(at(-20, 10), [outline], TOLERANCE_MM)
    snapToOutlines(at(4000, -40), [outline], TOLERANCE_MM)

    expect(outline).toEqual(HOUSE)
  })

  it('prefers the corner when a corner and a side are both in reach', () => {
    expect(snapToOutlines(at(30, -40), [HOUSE], TOLERANCE_MM)).toEqual({
      point: at(0, 0),
      along: at(1, 0),
      kind: 'corner',
    })
  })

  it('reports a point exactly on a corner as the corner, not the sides that meet there', () => {
    expect(snapToOutlines(at(WIDTH_MM, 0), [HOUSE], TOLERANCE_MM)?.kind).toBe('corner')
  })
})

describe('snapToOutlines reach and ties', () => {
  it('snaps to a side when its corner is out of reach', () => {
    expect(snapToOutlines(at(60, -40), [HOUSE], TOLERANCE_MM)).toEqual({
      point: at(60, 0),
      along: at(1, 0),
      kind: 'side',
    })
  })

  it('snaps a point exactly at the tolerance from a side and from a corner', () => {
    expect(snapToOutlines(at(4000, -TOLERANCE_MM), [HOUSE], TOLERANCE_MM)?.kind).toBe('side')
    expect(snapToOutlines(at(-30, -40), [HOUSE], TOLERANCE_MM)?.kind).toBe('corner')
  })

  it('finds nothing for a point just beyond the tolerance from a side or from a corner', () => {
    expect(snapToOutlines(at(4000, -51), [HOUSE], TOLERANCE_MM)).toBeUndefined()
    expect(snapToOutlines(at(-31, -40), [HOUSE], TOLERANCE_MM)).toBeUndefined()
  })

  it('finds nothing for a point 60 mm from a side', () => {
    expect(snapToOutlines(at(4000, -60), [HOUSE], TOLERANCE_MM)).toBeUndefined()
  })

  it('finds nothing for a point in the middle of an outline', () => {
    expect(snapToOutlines(at(4000, 3000), [HOUSE], TOLERANCE_MM)).toBeUndefined()
  })

  it('treats a side as a segment, not a line', () => {
    expect(snapToOutlines(at(WIDTH_MM + 200, -40), [HOUSE], TOLERANCE_MM)).toBeUndefined()
    expect(snapToOutlines(at(-200, -40), [HOUSE], TOLERANCE_MM)).toBeUndefined()
  })

  it('snaps to the nearer side of two outlines, whichever is listed first', () => {
    const toAnnex = { point: at(8030, 3000), along: at(0, -1), kind: 'side' }
    const toHouse = { point: at(WIDTH_MM, 3000), along: at(0, 1), kind: 'side' }

    expect(snapToOutlines(at(8020, 3000), [HOUSE, ANNEX], TOLERANCE_MM)).toEqual(toAnnex)
    expect(snapToOutlines(at(8020, 3000), [ANNEX, HOUSE], TOLERANCE_MM)).toEqual(toAnnex)
    expect(snapToOutlines(at(8010, 3000), [HOUSE, ANNEX], TOLERANCE_MM)).toEqual(toHouse)
    expect(snapToOutlines(at(8010, 3000), [ANNEX, HOUSE], TOLERANCE_MM)).toEqual(toHouse)
  })

  it('snaps to the nearer corner of two outlines, whichever is listed first', () => {
    const annexCorner = at(8030, 0)
    const houseCorner = at(WIDTH_MM, 0)

    expect(snapToOutlines(at(8025, -5), [HOUSE, ANNEX], TOLERANCE_MM)?.point).toEqual(annexCorner)
    expect(snapToOutlines(at(8025, -5), [ANNEX, HOUSE], TOLERANCE_MM)?.point).toEqual(annexCorner)
    expect(snapToOutlines(at(8005, -5), [HOUSE, ANNEX], TOLERANCE_MM)?.point).toEqual(houseCorner)
    expect(snapToOutlines(at(8005, -5), [ANNEX, HOUSE], TOLERANCE_MM)?.point).toEqual(houseCorner)
  })

  it('gives the direction of a side of an outline turned 30 degrees', () => {
    const outline = HOUSE.map(turned)
    const bottomMiddle = turned(at(WIDTH_MM / 2, 0))
    const outward = at(Math.sin(TURN_RADIANS), -Math.cos(TURN_RADIANS))
    const probe = at(bottomMiddle.x + outward.x * 40, bottomMiddle.y + outward.y * 40)

    const snap = snapToOutlines(probe, [outline], TOLERANCE_MM)

    expect(snap?.kind).toBe('side')
    expectPointNear(snap?.point, bottomMiddle)
    expectPointNear(snap?.along, at(Math.cos(TURN_RADIANS), Math.sin(TURN_RADIANS)))
  })

  it('gives the direction of the side that leaves a corner of an outline turned 30 degrees', () => {
    const outline = HOUSE.map(turned)
    const corner = outline[1]
    if (corner === undefined) throw new Error('the house fixture has no second corner')

    const snap = snapToOutlines(at(corner.x + 10, corner.y - 10), [outline], TOLERANCE_MM)

    expect(snap?.kind).toBe('corner')
    expectPointNear(snap?.point, corner)
    expectPointNear(snap?.along, at(-Math.sin(TURN_RADIANS), Math.cos(TURN_RADIANS)))
  })

  it('finds nothing when there are no outlines or an outline has no points', () => {
    expect(snapToOutlines(at(0, 0), [], TOLERANCE_MM)).toBeUndefined()
    expect(snapToOutlines(at(0, 0), [[]], TOLERANCE_MM)).toBeUndefined()
  })

  it('does not throw for an outline with a side of zero length, and still snaps to its other sides', () => {
    const withRepeat = [at(0, 0), at(0, 0), at(1000, 0), at(1000, 1000)]

    expect(() => snapToOutlines(at(0, 10), [withRepeat], TOLERANCE_MM)).not.toThrow()
    expect(snapToOutlines(at(500, -40), [withRepeat], TOLERANCE_MM)).toEqual({
      point: at(500, 0),
      along: at(1, 0),
      kind: 'side',
    })
  })

  it('does not throw for an outline that is a single repeated point', () => {
    const collapsed = [at(100, 100), at(100, 100)]

    expect(() => snapToOutlines(at(110, 110), [collapsed], TOLERANCE_MM)).not.toThrow()
    expect(snapToOutlines(at(400, 400), [collapsed], TOLERANCE_MM)).toBeUndefined()
  })
})

describe('snapToOutlines exact ties and the shortest side', () => {
  const FIRST = rectangle(at(0, 0), at(WIDTH_MM, DEPTH_MM))
  const SECOND = rectangle(at(20, 0), at(WIDTH_MM, DEPTH_MM))
  const SECOND_ABOVE = rectangle(at(0, 20), at(WIDTH_MM, DEPTH_MM))

  it('keeps the first outline corner when two outlines offer corners at the same distance', () => {
    expect(snapToOutlines(at(10, 0), [FIRST, SECOND], TOLERANCE_MM)?.point).toEqual(at(0, 0))
    expect(snapToOutlines(at(10, 0), [SECOND, FIRST], TOLERANCE_MM)?.point).toEqual(at(20, 0))
  })

  it('keeps the first outline side when two outlines offer sides at the same distance', () => {
    expect(snapToOutlines(at(4000, 10), [FIRST, SECOND_ABOVE], TOLERANCE_MM)?.point).toEqual(
      at(4000, 0),
    )
    expect(snapToOutlines(at(4000, 10), [SECOND_ABOVE, FIRST], TOLERANCE_MM)?.point).toEqual(
      at(4000, 20),
    )
  })

  it('counts a side exactly one length tolerance long, so its start is a corner', () => {
    const shortSide = [at(0, 0), at(LENGTH_TOLERANCE_MM, 0), at(1000, 1000), at(0, 1000)]

    expect(snapToOutlines(at(-10, 10), [shortSide], TOLERANCE_MM)).toEqual({
      point: at(0, 0),
      along: at(1, 0),
      kind: 'corner',
    })
  })
})
