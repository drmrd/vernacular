import { describe, expect, it } from 'vitest'
import { snappedPoint, type SnapTargets } from './face-diagram-geometry'

/**
 * A wall with one window, a triangle beside it whose long edge runs at 45 degrees, and an area
 * whose lower edge lies 80 mm above the head of the window.
 */
const TARGETS: SnapTargets = {
  face: { widthMm: 4000, heightMm: 2400 },
  openings: [{ fromMm: 1000, toMm: 2000, bottomMm: 900, topMm: 2100 }],
  others: [
    [
      { x: 2500, y: 0 },
      { x: 3500, y: 0 },
      { x: 3500, y: 1000 },
    ],
    [
      { x: 1200, y: 2180 },
      { x: 1800, y: 2180 },
      { x: 1800, y: 2300 },
      { x: 1200, y: 2300 },
    ],
  ],
}
const REACH_MM = 60

function expectAt(point: { x: number; y: number }, to: { x: number; y: number }): void {
  const snapped = snappedPoint(point, TARGETS, REACH_MM)

  expect(snapped.x).toBeCloseTo(to.x)
  expect(snapped.y).toBeCloseTo(to.y)
}

describe('snappedPoint', () => {
  it.each([
    ['the head of an opening', { x: 1500, y: 2070 }, { x: 1500, y: 2100 }],
    ['the sill of an opening', { x: 1500, y: 930 }, { x: 1500, y: 900 }],
    ['the left side of an opening', { x: 970, y: 1500 }, { x: 1000, y: 1500 }],
    ['the right side of an opening', { x: 2030, y: 1500 }, { x: 2000, y: 1500 }],
    ['the lower left corner of the face', { x: 30, y: 40 }, { x: 0, y: 0 }],
    ['the upper right corner of the face', { x: 3970, y: 2370 }, { x: 4000, y: 2400 }],
    ['an edge of another area', { x: 3020, y: 480 }, { x: 3000, y: 500 }],
    ['a target at the reach', { x: 1500, y: 2040 }, { x: 1500, y: 2100 }],
  ])('moves a point to %s within the reach', (_, point, to) => {
    expectAt(point, to)
  })

  it.each([
    ['the edge of an area over the head of an opening', 2150, 2180],
    ['the head of an opening under the edge of an area', 2130, 2100],
  ])('moves a point to the nearer of two targets, %s', (_, y, to) => {
    expectAt({ x: 1500, y }, { x: 1500, y: to })
  })

  it.each([
    ['just past the reach of a head', { x: 1500, y: 2030 }],
    ['in the middle of an opening', { x: 1500, y: 1500 }],
    ['on bare wall', { x: 500, y: 1500 }],
  ])('leaves a point %s where it is', (_, point) => {
    expectAt(point, point)
  })
})
