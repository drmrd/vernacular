// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { SKEWED_BOX } from '../../bay/bay-two-depths-face-test-support'
import { distance } from '../../geometry/point'
import { leftPerp, shift, subtract, unit } from '../../geometry/vector'
import type { Point } from '../../model/types'
import { exportedPlan } from './svg-bay-plan-test-support'
import { bareOf, inkedOf } from './wall-ink-test-support'

const START_CORNER = { x: 3100, y: -600 }
const END_CORNER = { x: 4900, y: -625 }
const FRONT_MM = distance(START_CORNER, END_CORNER)
const HALF_WALL = 75
/** The front starts and ends in the corners that it shares with the sides of the bay. */
const PAST_CORNER_MM = 80
/** The window is centered on the front, 150 mm from each corner. */
const WINDOW = { from: 150, to: FRONT_MM - 150 }

function parsed(svg: string): Document {
  return new DOMParser().parseFromString(svg, 'image/svg+xml')
}

/** Points at the given distances along the slanted front, `offset` out from its centerline each way. */
function frontPoints(distances: readonly number[], offset: number): Point[] {
  const along = unit(subtract(END_CORNER, START_CORNER))
  return distances
    .map((distanceMm) => shift(START_CORNER, along, distanceMm))
    .flatMap((point) => [-offset, offset].map((side) => shift(point, leftPerp(along), side)))
}

describe('SVG export of the slanted front of a skewed box bay', () => {
  it('draws the front as wall on each side of its window, along the slant', () => {
    const svg = parsed(exportedPlan([SKEWED_BOX.bay]))
    const beside = [PAST_CORNER_MM, WINDOW.from - 1, WINDOW.to + 1, FRONT_MM - PAST_CORNER_MM]
    const inWindow = [WINDOW.from + 1, FRONT_MM / 2, WINDOW.to - 1]

    expect(bareOf(svg, frontPoints(beside, HALF_WALL - 1))).toEqual([])
    expect(inkedOf(svg, frontPoints(beside.slice(1, 3), HALF_WALL + 1))).toEqual([])
    expect(inkedOf(svg, frontPoints(inWindow, HALF_WALL - 1))).toEqual([])
    expect(bareOf(svg, [START_CORNER, END_CORNER])).toEqual([])
  })

  it('draws a front with no window as wall from corner to corner', () => {
    const svg = parsed(exportedPlan([{ ...SKEWED_BOX.bay, facets: [] }]))
    const whole = [PAST_CORNER_MM, WINDOW.from, FRONT_MM / 2, WINDOW.to, FRONT_MM - PAST_CORNER_MM]

    expect(bareOf(svg, frontPoints(whole, HALF_WALL - 1))).toEqual([])
    expect(inkedOf(svg, frontPoints(whole.slice(1, 4), HALF_WALL + 1))).toEqual([])
    expect(bareOf(svg, [START_CORNER, END_CORNER])).toEqual([])
  })
})
