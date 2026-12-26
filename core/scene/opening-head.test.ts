import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { openingHeadArcs, type OpeningHeadArc } from './opening-head'

const WIDTH_MM = 900
const HALF_WIDTH_MM = WIDTH_MM / 2

describe('openingHeadArcs', () => {
  it('resolves a round head as one semicircle springing from the jambs', () => {
    const arcs = openingHeadArcs('round', WIDTH_MM)

    expect(arcs).toHaveLength(1)
    const [arc] = arcs
    expect(arc).toBeDefined()
    if (arc === undefined) return
    // The semicircle is centered on the springline midpoint, springs from the two
    // jambs, and rises a half-width to its crown.
    expect(arc.center).toEqual({ x: 0, y: 0 })
    expect(arc.from).toEqual({ x: -HALF_WIDTH_MM, y: 0 })
    expect(arc.to).toEqual({ x: HALF_WIDTH_MM, y: 0 })
    expect(arc.crown).toEqual({ x: 0, y: HALF_WIDTH_MM })
  })

  it('resolves an arched head as one shallow segmental arc below a semicircle', () => {
    const arcs = openingHeadArcs('arched', WIDTH_MM)

    expect(arcs).toHaveLength(1)
    const [arc] = arcs
    expect(arc).toBeDefined()
    if (arc === undefined) return
    // The arc springs from the two jambs.
    expect(arc.from).toEqual({ x: -HALF_WIDTH_MM, y: 0 })
    expect(arc.to).toEqual({ x: HALF_WIDTH_MM, y: 0 })
    // Its crown sits on the centerline, rising less than a semicircle would.
    expect(arc.crown.x).toBe(0)
    expect(arc.crown.y).toBeGreaterThan(0)
    expect(arc.crown.y).toBeLessThan(HALF_WIDTH_MM)
    // A segmental arch is part of a larger circle, so its center drops below the springline.
    expect(arc.center.x).toBe(0)
    expect(arc.center.y).toBeLessThan(0)
    // A genuine circular arc: the jambs and the crown are equidistant from the center.
    const radius = (p: { x: number; y: number }): number =>
      Math.hypot(p.x - arc.center.x, p.y - arc.center.y)
    expect(radius(arc.from)).toBeCloseTo(radius(arc.crown))
    expect(radius(arc.to)).toBeCloseTo(radius(arc.crown))
  })

  it('resolves a lancet head as two arcs meeting at a point above the springline', () => {
    const arcs = openingHeadArcs('lancet', WIDTH_MM)

    expect(arcs).toHaveLength(2)
    const [left, right] = arcs
    expect(left).toBeDefined()
    expect(right).toBeDefined()
    if (left === undefined || right === undefined) return
    // Both arcs rise to the same apex on the centerline, taller than a semicircle (a pointed arch).
    expect(left.to).toEqual(right.to)
    expect(left.to.x).toBe(0)
    expect(left.to.y).toBeGreaterThan(HALF_WIDTH_MM)
    // Each arc springs from one jamb and is centered on the opposite jamb (mirror images).
    expect(left.from).toEqual({ x: -HALF_WIDTH_MM, y: 0 })
    expect(left.center).toEqual({ x: HALF_WIDTH_MM, y: 0 })
    expect(right.from).toEqual({ x: HALF_WIDTH_MM, y: 0 })
    expect(right.center).toEqual({ x: -HALF_WIDTH_MM, y: 0 })
    // A genuine circular arc: the spring, the crown, and the apex share one radius.
    const leftRadius = (p: { x: number; y: number }): number =>
      Math.hypot(p.x - left.center.x, p.y - left.center.y)
    expect(leftRadius(left.from)).toBeCloseTo(leftRadius(left.crown))
    expect(leftRadius(left.to)).toBeCloseTo(leftRadius(left.crown))
  })
})

/** The distance from the center of an arc to a point, which is its radius for a point on it. */
function fromCenter(arc: OpeningHeadArc, point: Point): number {
  return Math.hypot(point.x - arc.center.x, point.y - arc.center.y)
}

/** Expects one arc from jamb to jamb through `(0, rise)`, around a center at `(0, centerY)`. */
function expectSegmentalArc(arcs: OpeningHeadArc[], rise: number, centerY: number): void {
  expect(arcs).toHaveLength(1)
  const [arc] = arcs as [OpeningHeadArc]
  expect(arc.from).toEqual({ x: -HALF_WIDTH_MM, y: 0 })
  expect(arc.to).toEqual({ x: HALF_WIDTH_MM, y: 0 })
  expect(arc.crown.x).toBeCloseTo(0)
  expect(arc.crown.y).toBeCloseTo(rise)
  expect(arc.center.x).toBeCloseTo(0)
  expect(arc.center.y).toBeCloseTo(centerY)
  expect(fromCenter(arc, arc.from)).toBeCloseTo(fromCenter(arc, arc.crown))
}

describe('openingHeadArcs with a highest rise below the usual one', () => {
  it.each([
    { shape: 'round', highestRise: 400, centerY: -53.125 },
    { shape: 'arched', highestRise: 150, centerY: -600 },
    { shape: 'lancet', highestRise: 300, centerY: -187.5 },
  ] as const)(
    'flattens the $shape head to the segmental arc of a rise of $highestRise',
    ({ shape, highestRise, centerY }) => {
      const arcs = openingHeadArcs(shape, WIDTH_MM, highestRise)

      expectSegmentalArc(arcs, highestRise, centerY)
    },
  )

  it('flattens a lancet at least half its width high to a drop arch', () => {
    const arcs = openingHeadArcs('lancet', WIDTH_MM, 600)

    expect(arcs).toHaveLength(2)
    const [left, right] = arcs as [OpeningHeadArc, OpeningHeadArc]
    expect(left.from).toEqual({ x: -HALF_WIDTH_MM, y: 0 })
    expect(right.from).toEqual({ x: HALF_WIDTH_MM, y: 0 })
    expect(left.center).toEqual({ x: 175, y: 0 })
    expect(right.center).toEqual({ x: -175, y: 0 })
    for (const arc of arcs) {
      expect(arc.to.x).toBeCloseTo(0)
      expect(arc.to.y).toBeCloseTo(600)
      expect(fromCenter(arc, arc.from)).toBeCloseTo(625)
      expect(fromCenter(arc, arc.to)).toBeCloseTo(625)
    }
  })

  it('makes a lancet of a rise of half its width a semicircle', () => {
    const arcs = openingHeadArcs('lancet', WIDTH_MM, HALF_WIDTH_MM)

    expect(Math.max(...arcs.map((arc) => arc.to.y))).toBeCloseTo(HALF_WIDTH_MM)
    for (const arc of arcs) {
      expect(arc.center.x).toBeCloseTo(0)
      expect(arc.center.y).toBeCloseTo(0)
    }
  })
})

describe('openingHeadArcs with a highest rise the head does not reach', () => {
  it.each([
    { shape: 'round', usualRise: HALF_WIDTH_MM },
    { shape: 'arched', usualRise: HALF_WIDTH_MM / 2 },
    { shape: 'lancet', usualRise: Math.sqrt(3) * HALF_WIDTH_MM },
  ] as const)('keeps the usual $shape head as it is', ({ shape, usualRise }) => {
    const usual = openingHeadArcs(shape, WIDTH_MM)

    expect(Math.max(...usual.flatMap((arc) => [arc.to.y, arc.crown.y]))).toBeCloseTo(usualRise)
    expect(openingHeadArcs(shape, WIDTH_MM, 2000)).toEqual(usual)
  })
})
