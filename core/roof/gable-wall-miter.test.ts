import { describe, expect, it } from 'vitest'
import { distance } from '../geometry/point'
import type { Point } from '../model/types'
import { gableWallMiter, type StandingGableWall } from './gable-wall-miter'

const SIDE_MM = 6000
const SHORT_MM = 300
const CORNER: Point = { x: SIDE_MM, y: SIDE_MM }
/** At 90 degrees beside a 200 mm wall, this thickness puts the two crossings 800 mm apart. */
const AT_LIMIT_MM = 774.5966692414835

/** A 200 mm gable wall centered on its edge, drawn from `startMm` along it to its end. */
function standing(
  edgeId: string,
  [from, to]: [Point, Point],
  { startMm = 0, bottom = 2700, top = 5700, thickness = 200, centerOffset = 0 } = {},
): StandingGableWall {
  const heights = { topAtFrom: top, topAtTo: top, bottomAtFrom: bottom, bottomAtTo: bottom }
  const pieces = [{ fromMm: startMm, toMm: SIDE_MM, ...heights }]
  return {
    wall: { roofId: 'roof', edgeId, from, to, pieces },
    strip: { thickness, centerOffset },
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

interface CornerShape {
  /** The interior angle of the corner. */
  degrees: number
  /** The thickness of the wall that arrives at the corner, then of the one that leaves it. */
  thickness?: [number, number]
  centerOffset?: number
}

/** Two walls that meet at a corner: one runs east to it, the other turns left there. */
function cornerOf({ degrees, thickness = [200, 200], centerOffset = 0 }: CornerShape) {
  const corner = { x: SIDE_MM, y: 0 }
  const turn = ((180 - degrees) * Math.PI) / 180
  const far = { x: corner.x + SIDE_MM * Math.cos(turn), y: SIDE_MM * Math.sin(turn) }
  const [first, second] = thickness
  return [
    standing('arriving', [{ x: 0, y: 0 }, corner], { thickness: first, centerOffset }),
    standing('leaving', [corner, far], { thickness: second, centerOffset }),
  ] as const
}

/** Whether each of the two walls is cut at the corner. */
function cutsOf(shape: CornerShape): boolean[] {
  const [arriving, leaving] = cornerOf(shape)
  const walls = [arriving, leaving]
  return [
    gableWallMiter(arriving, 'to', walls) !== undefined,
    gableWallMiter(leaving, 'from', walls) !== undefined,
  ]
}

// The walls below end square where their faces cross farther than four half thicknesses of the
// thinner wall from the crossing of the center lines: 400 mm for 200 mm walls, 228 mm with 114 mm.
describe('the limit on the miter of a gable wall', () => {
  it.each<[string, CornerShape, boolean]>([
    ['30 degrees, crossing 386 mm out', { degrees: 30 }, true],
    ['28.5 degrees, crossing 406 mm out', { degrees: 28.5 }, false],
    ['30 degrees, walls inside the outline', { degrees: 30, centerOffset: 100 }, true],
    ['28.5 degrees, walls inside the outline', { degrees: 28.5, centerOffset: 100 }, false],
    [
      '35 degrees beside a 114 mm wall, crossing 262 mm out',
      { degrees: 35, thickness: [200, 114] },
      false,
    ],
    [
      '35 degrees after a 114 mm wall, crossing 262 mm out',
      { degrees: 35, thickness: [114, 200] },
      false,
    ],
  ])('judges both walls alike at %s', (_case, shape, isCut) => {
    expect(cutsOf(shape)).toEqual([isCut, isCut])
  })

  it('miters both walls where the crossings lie exactly at the limit', () => {
    const corner = { x: SIDE_MM, y: 0 }
    const walls = [
      standing('arriving', [{ x: 0, y: 0 }, corner], { thickness: AT_LIMIT_MM }),
      standing('leaving', [corner, CORNER]),
    ]

    expect(distance({ x: 0, y: 0 }, { x: 200, y: AT_LIMIT_MM })).toBe(800)
    expect(gableWallMiter(walls[0]!, 'to', walls)).toBeDefined()
    expect(gableWallMiter(walls[1]!, 'from', walls)).toBeDefined()
  })

  it('does not depend on the tops that the elevations give at the corner', () => {
    const walls = [east(), standing('north', [CORNER, { x: 0, y: SIDE_MM }], { top: 4700 })]

    expect(gableWallMiter(walls[0]!, 'to', walls)?.reachMm).toBe(6100)
    expect(gableWallMiter(walls[1]!, 'from', walls)?.reachMm).toBe(-100)
  })
})
