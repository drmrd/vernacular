import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { gableWallMiter, type StandingGableWall } from './gable-wall-miter'

const SIDE_MM = 6000
const SHORT_MM = 300
const CORNER: Point = { x: SIDE_MM, y: SIDE_MM }

/** A 200 mm gable wall centered on its edge, drawn from `startMm` along it to its end. */
function standing(
  edgeId: string,
  [from, to]: [Point, Point],
  { startMm = 0, bottom = 2700 } = {},
): StandingGableWall {
  const heights = { topAtFrom: 5700, topAtTo: 5700, bottomAtFrom: bottom, bottomAtTo: bottom }
  const pieces = [{ fromMm: startMm, toMm: SIDE_MM, ...heights }]
  return {
    wall: { roofId: 'roof', edgeId, from, to, pieces },
    strip: { thickness: 200, centerOffset: 0 },
  }
}

const east = (bottom?: number): StandingGableWall =>
  standing('east', [{ x: SIDE_MM, y: 0 }, CORNER], { bottom })

const north = (startMm?: number): StandingGableWall =>
  standing('north', [CORNER, { x: 0, y: SIDE_MM }], { startMm })

describe('the miter of a gable wall', () => {
  it('reaches the outer crossing where the two ends meet at the corner', () => {
    const walls = [east(), north()]

    expect(gableWallMiter(walls[0]!, 'to', walls)?.reachMm).toBe(6100)
  })

  it('is not cut where the other wall stops short of the corner', () => {
    const walls = [east(3700), north(SHORT_MM)]

    expect(gableWallMiter(walls[0]!, 'to', walls)).toBeUndefined()
    expect(gableWallMiter(walls[1]!, 'from', walls)).toBeUndefined()
  })
})
