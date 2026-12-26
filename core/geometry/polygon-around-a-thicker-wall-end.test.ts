import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { insetPolygon, outsetEdges, outsetPolygon } from './polygon'

const THICK_HALF = 225
const THIN_HALF = 57
const SIDE_HALF = 150
const RUN_MM = 8000
const LEG_MM = 6000
const PLACES = 3

const radians = (degrees: number): number => (degrees * Math.PI) / 180

const polar = (length: number, degrees: number): Point => ({
  x: length * Math.cos(radians(degrees)),
  y: length * Math.sin(radians(degrees)),
})

/**
 * A room with a sharp corner at the origin, counterclockwise: the first side leaves the origin
 * eastward and the last one arrives there along the angle.
 */
function roomInCorner(degrees: number): Point[] {
  const far = polar(LEG_MM, degrees)
  return [{ x: 0, y: 0 }, { x: RUN_MM, y: 0 }, { x: RUN_MM, y: far.y }, far]
}

/** The room around that corner, which has the corner as a notch in its east side. */
function roomAroundCorner(degrees: number): Point[] {
  return [
    { x: -4000, y: -4000 },
    { x: RUN_MM, y: -4000 },
    { x: RUN_MM, y: 0 },
    { x: 0, y: 0 },
    { x: RUN_MM, y: RUN_MM * Math.tan(radians(degrees)) },
    { x: RUN_MM, y: LEG_MM },
    { x: -4000, y: LEG_MM },
  ]
}

/** Thin along the east side and thick along the angle. */
const THIN_FIRST = [THIN_HALF, SIDE_HALF, SIDE_HALF, THICK_HALF]

/** The corner of the square end of the thick wall along the angle, on its far side. */
const squareEndCorner = (degrees: number): Point => polar(THICK_HALF, degrees + 90)

/** Where the outer face of the thin wall along the east side crosses the line of that end. */
const onEndLine = (degrees: number): Point => ({
  x: THIN_HALF * Math.tan(radians(degrees)),
  y: -THIN_HALF,
})

function expectCorner(actual: Point | undefined, expected: Point): void {
  expect(actual?.x).toBeCloseTo(expected.x, PLACES)
  expect(actual?.y).toBeCloseTo(expected.y, PLACES)
}

describe('the outline around a sharp corner of a thick and a thin wall', () => {
  it.each([10, 20, 45, 60, 75])(
    'goes around the square end of the thick wall to the outer face of the thin one at %s degrees',
    (degrees) => {
      const outline = outsetPolygon(roomInCorner(degrees), THIN_FIRST)

      expect(outline).toHaveLength(5)
      expectCorner(outline[0], squareEndCorner(degrees))
      expectCorner(outline[1], onEndLine(degrees))
    },
  )

  it('lists the two corners along the outline where the thin wall arrives at the corner', () => {
    const outline = outsetPolygon(roomInCorner(20), [THICK_HALF, SIDE_HALF, SIDE_HALF, THIN_HALF])

    expect(outline).toHaveLength(5)
    expectCorner(outline[0], { x: 0, y: THIN_HALF / Math.cos(radians(20)) })
    expectCorner(outline[1], { x: 0, y: -THICK_HALF })
  })

  it('gives the wall faces on both sides of the two corners', () => {
    const edges = outsetEdges(roomInCorner(20), THIN_FIRST)

    expectCorner(edges[3]?.to, squareEndCorner(20))
    expectCorner(edges[0]?.from, onEndLine(20))
  })

  it('goes around the square end in the room on the outer side of the corner', () => {
    const offsets = [SIDE_HALF, SIDE_HALF, THIN_HALF, THICK_HALF, SIDE_HALF, SIDE_HALF, SIDE_HALF]

    const clear = insetPolygon(roomAroundCorner(20), offsets)

    expect(clear).toHaveLength(8)
    expectCorner(clear[3], onEndLine(20))
    expectCorner(clear[4], squareEndCorner(20))
  })

  it('keeps the one corner on the inner side', () => {
    const clear = insetPolygon(roomInCorner(20), THIN_FIRST)

    expect(clear).toHaveLength(4)
    const reach = (THICK_HALF + THIN_HALF * Math.cos(radians(20))) / Math.sin(radians(20))
    expectCorner(clear[0], { x: reach, y: THIN_HALF })
  })
})

describe('the outline around a sharp corner that keeps one outer corner', () => {
  it('keeps it at 76 degrees, where the shared corner leaves the thick wall whole', () => {
    const outline = outsetPolygon(roomInCorner(76), THIN_FIRST)

    expect(outline).toHaveLength(4)
    const reach = (THICK_HALF + THIN_HALF * Math.cos(radians(76))) / Math.sin(radians(76))
    expectCorner(outline[0], { x: -reach, y: -THIN_HALF })
  })

  it('keeps it where the square end stops within the tolerance of the far face', () => {
    const outline = outsetPolygon(roomInCorner(60), [99.9995, SIDE_HALF, SIDE_HALF, 200])

    expect(outline).toHaveLength(4)
  })

  it('keeps it where the outline doubles back on itself', () => {
    const doubledBack = [
      { x: 0, y: 0 },
      { x: 3000, y: 0 },
      { x: 1000, y: 0 },
      { x: 1000, y: 2000 },
      { x: 0, y: 2000 },
    ]
    const offsets = [THIN_HALF, THICK_HALF, SIDE_HALF, SIDE_HALF, SIDE_HALF]

    const outline = outsetPolygon(doubledBack, offsets)

    expect(outline).toHaveLength(offsets.length)
    expectCorner(outline[1], { x: 3000, y: THICK_HALF })
  })

  it('keeps it between two walls of one thickness', () => {
    const outline = outsetPolygon(roomInCorner(30), [SIDE_HALF, SIDE_HALF, SIDE_HALF, SIDE_HALF])

    expect(outline).toHaveLength(4)
    expectCorner(outline[0], { x: -SIDE_HALF / Math.tan(radians(15)), y: -SIDE_HALF })
  })

  it.each([
    { name: 'thin', offsets: [0, SIDE_HALF, SIDE_HALF, THICK_HALF], corner: { x: -450, y: 0 } },
    {
      name: 'thick',
      offsets: [THIN_HALF, SIDE_HALF, SIDE_HALF, 0],
      corner: { x: -THIN_HALF / Math.tan(radians(30)), y: -THIN_HALF },
    },
  ])('keeps it beside a shared $name wall, whose side does not move', ({ offsets, corner }) => {
    const outline = outsetPolygon(roomInCorner(30), offsets)

    expect(outline).toHaveLength(4)
    expectCorner(outline[0], corner)
  })
})
