import { describe, expect, it } from 'vitest'
import { SKEWED_BOX } from '../../bay/bay-two-depths-face-test-support'
import type { Bay } from '../../model/bay'
import type { Point } from '../../model/types'
import { exportedPlan, planToHouse, wallStrokes } from './svg-bay-plan-test-support'

const FRONT = 'bay:bay-1:facet:1'
const START_CORNER = { x: 3100, y: -600 }
const END_CORNER = { x: 4900, y: -625 }

/** The strokes of the front facet in the house, from the start side to the end side. */
function frontStrokesOf(bay: Bay): { from: Point; to: Point; cap: string }[] {
  const svg = exportedPlan([bay])
  const toHouse = planToHouse(svg)
  return wallStrokes(svg)
    .filter((stroke) => stroke.wallId === FRONT)
    .map(({ from, to, cap }) => ({ from: toHouse(from), to: toHouse(to), cap }))
    .sort((a, b) => a.from.x - b.from.x)
}

function expectStroke(
  actual: { from: Point; to: Point; cap: string } | undefined,
  [from, to]: readonly [Point, Point],
  cap: string,
): void {
  expect(actual?.from.x).toBeCloseTo(from.x, 2)
  expect(actual?.from.y).toBeCloseTo(from.y, 2)
  expect(actual?.to.x).toBeCloseTo(to.x, 2)
  expect(actual?.to.y).toBeCloseTo(to.y, 2)
  expect(actual?.cap).toBe(cap)
}

describe('SVG export of the slanted front of a skewed box bay', () => {
  it('draws the front as one stroke on each side of its window, along the slant', () => {
    const strokes = frontStrokesOf(SKEWED_BOX.bay)

    expect(strokes).toHaveLength(2)
    expectStroke(strokes[0], [START_CORNER, { x: 3249.986, y: -602.083 }], 'butt')
    expectStroke(strokes[1], [{ x: 4750.014, y: -622.917 }, END_CORNER], 'butt')
  })

  it('draws a front with no window as one stroke from corner to corner', () => {
    const strokes = frontStrokesOf({ ...SKEWED_BOX.bay, facets: [] })

    expect(strokes).toHaveLength(1)
    expectStroke(strokes[0], [START_CORNER, END_CORNER], 'round')
  })
})
