import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { porchPlacement } from './porch-placement'
import {
  attachedCount,
  expectOutlineCorners,
  FLOOR_ID,
  placed,
  projectWith,
  turnedAboutTheOrigin,
  type House,
} from './porch-placement-across-a-corner-test-support'

const TURN_DEGREES = 30
const SKEW_DEGREES = 20
const THICKNESSES_MM = [100, 316]

function corners(...pairs: [number, number][]): Point[] {
  return pairs.map(([x, y]) => ({ x, y }))
}

/**
 * The house is the box from (0, 0) to (10000, 6000). This rectangle reaches 2000 past its south
 * and west faces and 4000 up its west face, so it covers the south-west corner of the house.
 */
const SOUTH_WEST_RECTANGLE = corners([-2000, -2000], [10000, -2000], [10000, 4000], [-2000, 4000])
/**
 * The rectangle less the house is the south strip x in [-2000, 10000], y in [-2000, 0] and the west
 * strip x in [-2000, 0], y in [0, 4000]: an L, counterclockwise from its outer corner, whose inside
 * corner is (0, 0). The corner (10000, 4000) of the rectangle lies on the east face and is not a
 * corner of the L.
 */
const WRAP_AROUND = corners(
  [-2000, -2000],
  [10000, -2000],
  [10000, 0],
  [0, 0],
  [0, 4000],
  [-2000, 4000],
)

/** A rectangle that covers the south-west and south-east corners of the house. */
const BOTH_CORNERS_RECTANGLE = corners([-3000, -2000], [12000, -2000], [12000, 4000], [-3000, 4000])
/**
 * Less the house this leaves the south strip x in [-3000, 12000], y in [-2000, 0] and the strips up
 * both sides: x in [-3000, 0] and x in [10000, 12000], each y in [0, 4000]. A U of eight corners
 * whose inside corners are (0, 0) and (10000, 0).
 */
const U_AROUND = corners(
  [-3000, -2000],
  [12000, -2000],
  [12000, 4000],
  [10000, 4000],
  [10000, 0],
  [0, 0],
  [0, 4000],
  [-3000, 4000],
)

function rotatedStart(drawn: readonly Point[], offset: number): Point[] {
  return [...drawn.slice(offset), ...drawn.slice(0, offset)]
}

function place(house: House, drawn: readonly Point[]) {
  return placed(porchPlacement(projectWith(house), FLOOR_ID, drawn))
}

describe('porchPlacement of a rectangle across a corner of the house', () => {
  const starts = [0, 1, 2, 3]

  it.each(starts)(
    'cuts the house out of a rectangle drawn counterclockwise from corner %i, leaving an L',
    (offset) => {
      const porch = place({}, rotatedStart(SOUTH_WEST_RECTANGLE, offset))

      expectOutlineCorners(porch, WRAP_AROUND)
      expect(attachedCount(porch)).toBe(2)
    },
  )

  it.each(starts)(
    'cuts the house out of a rectangle drawn clockwise from corner %i, leaving the same L',
    (offset) => {
      const porch = place({}, rotatedStart([...SOUTH_WEST_RECTANGLE].reverse(), offset))

      expectOutlineCorners(porch, WRAP_AROUND)
      expect(attachedCount(porch)).toBe(2)
    },
  )

  it('marks the edges on the south face and the west face attached', () => {
    const porch = place({}, SOUTH_WEST_RECTANGLE)

    const attached = porch.outline.flatMap((edge, index) =>
      edge.kind === 'attached'
        ? [[edge.start, (porch.outline[(index + 1) % porch.outline.length] ?? edge).start]]
        : [],
    )
    expect(attached).toEqual(
      expect.arrayContaining([
        [
          { x: 10000, y: 0 },
          { x: 0, y: 0 },
        ],
        [
          { x: 0, y: 0 },
          { x: 0, y: 4000 },
        ],
      ]),
    )
  })

  it('stores the cut outline only, with no corner of the drawn rectangle that lies in the house', () => {
    const porch = place({}, SOUTH_WEST_RECTANGLE)

    const starts = porch.outline.map((edge) => edge.start)
    expect(starts).not.toContainEqual({ x: 10000, y: 4000 })
    const inside = starts.filter((p) => p.x > 0 && p.x < 10000 && p.y > 0 && p.y < 6000)
    expect(inside).toEqual([])
  })

  it('records nothing of the drawn rectangle beside the outline', () => {
    const against = place({}, corners([2000, -2000], [8000, -2000], [8000, 0], [2000, 0]))

    const across = place({}, SOUTH_WEST_RECTANGLE)

    expect(Object.keys(across).sort()).toEqual(Object.keys(against).sort())
    expect(JSON.stringify(across)).not.toContain('"corners"')
  })

  it('cuts a rectangle that covers two corners of the house into a U of eight corners', () => {
    const porch = place({}, BOTH_CORNERS_RECTANGLE)

    expectOutlineCorners(porch, U_AROUND)
    expect(attachedCount(porch)).toBe(3)
  })

  it('cuts a clockwise rectangle that covers two corners into the same U', () => {
    const porch = place({}, [...BOTH_CORNERS_RECTANGLE].reverse())

    expectOutlineCorners(porch, U_AROUND)
  })

  it('still gives a rectangle for a rectangle along one wall', () => {
    const porch = place({}, corners([2000, -2000], [8000, -2000], [8000, 0], [2000, 0]))

    expectOutlineCorners(porch, corners([2000, -2000], [8000, -2000], [8000, 0], [2000, 0]))
    expect(attachedCount(porch)).toBe(1)
  })
})

describe('porchPlacement across a corner of houses of other makes', () => {
  it.each(THICKNESSES_MM)('cuts at the outer faces of walls %i mm thick', (thickness) => {
    const porch = place({ thickness }, SOUTH_WEST_RECTANGLE)

    expectOutlineCorners(porch, WRAP_AROUND)
    expect(attachedCount(porch)).toBe(2)
  })

  it('cuts at the faces of a house turned 30 degrees, leaving the L turned with it', () => {
    const turnedRectangle = turnedAboutTheOrigin(SOUTH_WEST_RECTANGLE, TURN_DEGREES)

    const porch = place({ turnedDegrees: TURN_DEGREES }, turnedRectangle)

    expectOutlineCorners(porch, turnedAboutTheOrigin(WRAP_AROUND, TURN_DEGREES))
    expect(attachedCount(porch)).toBe(2)
  })

  it('cuts at the faces of a house turned 30 degrees, for a clockwise rectangle and the U', () => {
    const turnedRectangle = turnedAboutTheOrigin(
      [...BOTH_CORNERS_RECTANGLE].reverse(),
      TURN_DEGREES,
    )

    const porch = place({ turnedDegrees: TURN_DEGREES }, turnedRectangle)

    expectOutlineCorners(porch, turnedAboutTheOrigin(U_AROUND, TURN_DEGREES))
    expect(attachedCount(porch)).toBe(3)
  })

  it('cuts a house of two rooms side by side as one, with no sliver at the wall between them', () => {
    // The partition stands at x = 5000 from the south wall to the north wall. The rectangle reaches
    // up to y = 4000, across the partition, so a gap between the room outlines would show.
    const porch = place({ partition: true }, SOUTH_WEST_RECTANGLE)

    expectOutlineCorners(porch, WRAP_AROUND)
    expect(attachedCount(porch)).toBe(2)
  })

  it('cuts a house of two rooms of 316 mm walls the same way', () => {
    const porch = place({ partition: true, thickness: 316 }, BOTH_CORNERS_RECTANGLE)

    expectOutlineCorners(porch, U_AROUND)
  })

  it('cuts a turned house of two rooms the same way', () => {
    const house = { partition: true, turnedDegrees: TURN_DEGREES }

    const porch = place(house, turnedAboutTheOrigin(SOUTH_WEST_RECTANGLE, TURN_DEGREES))

    expectOutlineCorners(porch, turnedAboutTheOrigin(WRAP_AROUND, TURN_DEGREES))
  })
})

describe('porchPlacement refusals of a rectangle on the house', () => {
  const refusal = (house: House, drawn: readonly Point[]) =>
    porchPlacement(projectWith(house), FLOOR_ID, drawn)

  it('refuses a rectangle that lies wholly inside the house', () => {
    const inside = corners([2000, 2000], [4000, 2000], [4000, 4000], [2000, 4000])

    expect(refusal({}, inside)).toEqual({ refusal: 'inside-the-house' })
  })

  it('refuses a rectangle that goes around the house, which leaves a ring', () => {
    const around = corners([-2000, -2000], [12000, -2000], [12000, 8000], [-2000, 8000])

    expect(refusal({}, around)).toEqual({ refusal: 'inside-the-house' })
  })

  it('refuses a rectangle that cuts through the house, which leaves two pieces', () => {
    const through = corners([4000, -2000], [6000, -2000], [6000, 8000], [4000, 8000])

    expect(refusal({}, through)).toEqual({ refusal: 'inside-the-house' })
  })

  it('refuses a rectangle that crosses a wall turned 20 degrees from its sides', () => {
    const skewed = { turnedDegrees: SKEW_DEGREES }

    expect(refusal(skewed, SOUTH_WEST_RECTANGLE)).toEqual({ refusal: 'inside-the-house' })
  })

  it('names an arm that is narrower than a pier a rectangle where no porch fits', () => {
    // The west arm is 300 wide, less than the 400 mm piers of a Victorian porch.
    const narrowArm = corners([-300, -2000], [10000, -2000], [10000, 4000], [-300, 4000])

    expect(refusal({}, narrowArm)).toEqual({ refusal: 'no-porch-fits' })
  })
})
