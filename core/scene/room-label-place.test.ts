import { describe, expect, it } from 'vitest'
import type { PlanRegion } from '../geometry/region-difference'
import type { Point } from '../model/types'
import { roomLabelAnchor } from './room-label-anchor'
import { boxOnFloor, placeRoomLabel } from './room-label-place'
import { L_SHAPE, onlyRoom, TWO_SQUARES_AND_A_PASSAGE } from './room-label-place-test-support'

function square(min: number, side: number): Point[] {
  return [
    { x: min, y: min },
    { x: min + side, y: min },
    { x: min + side, y: min + side },
    { x: min, y: min + side },
  ]
}

/** A piece of 1000 mm with a hole in its middle, and a second piece beyond a gap. */
const FLOOR: PlanRegion[] = [
  { outline: square(0, 1000), holes: [square(400, 200)] },
  { outline: square(2000, 1000), holes: [] },
]

describe('boxOnFloor', () => {
  it.each([
    { where: 'on one piece, clear of its hole', min: [50, 50], max: [350, 200], on: true },
    { where: 'on the second piece', min: [2100, 2100], max: [2400, 2300], on: true },
    { where: 'across the outline', min: [800, 50], max: [1100, 200], on: false },
    { where: 'across the edge of a hole', min: [300, 450], max: [500, 500], on: false },
    { where: 'around a hole', min: [300, 300], max: [700, 700], on: false },
    { where: 'from one piece to the other', min: [900, 900], max: [2100, 2100], on: false },
  ])('is $on for a box $where', ({ min, max, on }) => {
    const box = { min: { x: min[0]!, y: min[1]! }, max: { x: max[0]!, y: max[1]! } }

    expect(boxOnFloor(box, FLOOR)).toBe(on)
  })
})

/** The place that the search gives, and every place that it asked about, in order. */
function search(outline: readonly Point[], count: number, shownAt: (place: Point) => number) {
  const room = onlyRoom({ outline })
  const asked: Point[] = []
  const found = placeRoomLabel(room, {
    count,
    shownAt: (place) => {
      asked.push(place)
      return shownAt(place)
    },
  })
  return { found, asked, anchor: roomLabelAnchor(room) }
}

/** The arm of the L that runs along x; its label anchor is in the other arm. */
const inTheArmAlongX = (place: Point): boolean => place.x > 2000

describe('placeRoomLabel', () => {
  it.each([1, 2])('stops at the first place that shows all of %d lines', (count) => {
    const { found, asked } = search(L_SHAPE, count, (place) => (inTheArmAlongX(place) ? count : 0))

    expect(found.shown).toBe(count)
    expect(inTheArmAlongX(found.place)).toBe(true)
    expect(asked.filter(inTheArmAlongX)).toEqual([found.place])
    expect(asked.at(-1)).toEqual(found.place)
  })

  it('goes on from a place that shows one line to a place that shows both', () => {
    const { found } = search(L_SHAPE, 2, (place) => (inTheArmAlongX(place) ? 2 : 1))

    expect(found.shown).toBe(2)
    expect(inTheArmAlongX(found.place)).toBe(true)
  })

  it('takes the first of the places that show more lines than the anchor', () => {
    const awayFromTheAnchor = (place: Point) => (Math.abs(place.y - 4500) > 1000 ? 1 : 0)

    const { found } = search(TWO_SQUARES_AND_A_PASSAGE, 2, awayFromTheAnchor)

    expect(found).toEqual({ place: { x: 1500, y: 1500 }, shown: 1 })
  })

  it('prefers the label anchor when no place shows more lines', () => {
    const { found, anchor } = search(L_SHAPE, 2, () => 1)

    expect(found).toEqual({ place: anchor, shown: 1 })
  })

  it('gives the label anchor and no line when no place holds a line', () => {
    const { found, anchor } = search(L_SHAPE, 2, () => 0)

    expect(found).toEqual({ place: anchor, shown: 0 })
  })
})
