import { describe, expect, it } from 'vitest'

import type { Point, Wall } from '../model/types'
import {
  at,
  deriveDrawing,
  drawingKeys,
  drawingOf,
  eastPiece,
  partitionEndingAt,
  wallOf,
  westPiece,
} from './partition-end-test-support'
import { isPointFootprint } from './wall-footprint'

const DEGREES_PER_HALF_TURN = 180
const radians = (degrees: number): number => (degrees * Math.PI) / DEGREES_PER_HALF_TURN

/** The point `length` mm from the origin at `degrees` counterclockwise from east. */
const toward = (degrees: number, length: number): Point =>
  at(length * Math.cos(radians(degrees)), length * Math.sin(radians(degrees)))

describe('how far from a junction an end can be buried', () => {
  it('is set by the other walls, so a longer thick stub stays drawn inside thin ones', () => {
    const walls = [
      wallOf('stub', [at(0, 0), at(0, 500)], 300),
      wallOf('left', [at(0, 0), at(-800, 5000)], 200),
      wallOf('right', [at(0, 0), at(800, 5000)], 200),
    ]

    expect(drawingOf(walls).points).toBe(0)
  })

  it('is set by the thickest of them, so a thin wall beside does not shorten it', () => {
    const walls = [
      wallOf('through', [at(-4000, 0), at(4000, 0)], 600),
      wallOf('slant', [at(0, 0), at(2000, -2000)], 100),
      wallOf('partition', [at(0, -3000), at(0, 250)]),
    ]

    expect(drawingOf(walls).points).toBe(1)
  })
})

describe('a stub end that must stay drawn', () => {
  it('has only one other wall at its junction, though it ends inside that wall', () => {
    const walls = [
      wallOf('long', [at(0, 0), at(4000, 0)], 600),
      wallOf('stub', [at(0, 0), at(150, 150)]),
    ]

    expect(drawingOf(walls).points).toBe(0)
  })
})

describe('a stub end inside the core of a junction', () => {
  it('is buried where the core covers it twice', () => {
    const walls = [
      wallOf('stub', [at(0, 0), toward(40, 50)], 100),
      ...[20, 50, 55, 85].map((degrees) =>
        wallOf(`wall-${degrees}`, [at(0, 0), toward(degrees, 3000)], 100),
      ),
    ]

    const [stub] = deriveDrawing(walls).footprints

    expect(stub && isPointFootprint(stub)).toBe(true)
  })
})

describe('two stubs that both end inside the end of a thick wall', () => {
  it.each([
    { rank: 'longer', upperThickness: 114, lowerEnd: at(160, -120) },
    { rank: 'thicker', upperThickness: 300, lowerEnd: at(200, -150) },
  ])('keep the $rank one drawn and bury the other', ({ upperThickness, lowerEnd }) => {
    const walls = [
      wallOf('long', [at(0, 0), at(4000, 0)], 600),
      wallOf('upper', [at(0, 0), at(200, 150)], upperThickness),
      wallOf('lower', [at(0, 0), lowerEnd]),
    ]

    const { footprints } = deriveDrawing(walls)

    expect(footprints.map(isPointFootprint)).toEqual([false, false, true])
  })
})

describe('two stubs where one is longer and the other thicker', () => {
  it('keep the longer one drawn, so that two pieces remain at the junction', () => {
    const walls = [
      wallOf('long', [at(0, 0), at(3000, 0)], 610),
      wallOf('thick', [at(0, 0), toward(45, 250)], 300),
      wallOf('thin', [at(0, 0), toward(-60, 260)]),
    ]

    const { footprints } = deriveDrawing(walls)

    expect(footprints.map(isPointFootprint)).toEqual([false, true, false])
  })
})

describe('a stub end that the two pieces left beside it cover', () => {
  it('is buried after a shorter and much thicker stub has stayed drawn', () => {
    const walls = [
      wallOf('long', [at(0, 0), at(4000, 0)], 600),
      wallOf('slender', [at(0, 0), at(0, 250)]),
      wallOf('broad', [at(0, 0), at(-200, 0)], 500),
    ]

    const { footprints } = deriveDrawing(walls)

    expect(footprints.map(isPointFootprint)).toEqual([false, true, false])
  })
})

describe('three short ends at the end of a thick wall', () => {
  it('judge the longest last, so the shorter ones stay drawn', () => {
    const walls = [
      wallOf('south', [at(0, 0), at(0, -3000)], 300),
      wallOf('west', [at(0, 0), at(-100, 0)], 100),
      wallOf('east', [at(0, 0), at(100, 0)], 300),
      wallOf('slant', [at(0, 0), at(-92, -92)]),
    ]

    const { footprints } = deriveDrawing(walls)

    expect(footprints.map(isPointFootprint)).toEqual([false, false, false, true])
  })
})

const mirrored = ({ x, y }: Point): Point => at(-x, y)

/** The partition of 114 mm at 45 degrees, from the southeast to just past the far face. */
const fromTheSoutheast = (): Wall[] => partitionEndingAt(at(-130, 130), at(3000, -3000))

describe('a slanted partition from the other side that ends across the far face', () => {
  it('cuts that face where its one corner passes it', () => {
    const across = 57 / Math.SQRT2
    const nearWest = at(150 - 57 * Math.SQRT2, -150)
    const nearEast = at(150 + 57 * Math.SQRT2, -150)
    const capMeetsFace = at(-110, 150)
    const leaves = at(-150 + 57 * Math.SQRT2, 150)
    const startCorners = [at(-3000 - across, -3000 + across), at(-3000 + across, -3000 - across)]
    const endCorners = [at(130 - across, 130 + across), at(130 + across, 130 - across)]

    expect(drawingOf(fromTheSoutheast())).toEqual(
      drawingKeys({
        pieces: [
          westPiece(nearWest, capMeetsFace),
          eastPiece(nearEast, leaves),
          [...startCorners.map(mirrored), nearWest, nearEast],
          [...endCorners.map(mirrored), leaves, capMeetsFace],
        ],
        fills: [[nearWest, nearEast, leaves, capMeetsFace]],
        points: 0,
      }),
    )
  })
})

describe('a short wall whose end misses the face of the thick wall beside it', () => {
  it('keeps the shared corner past its end', () => {
    const lean = radians(100)
    const walls = [
      wallOf('stub', [at(0, 0), at(200, 0)]),
      wallOf('thick', [at(0, 0), toward(100, 3000)], 600),
      wallOf('third', [at(0, 0), at(0, -3000)]),
    ]

    const [, thick] = deriveDrawing(walls).footprints

    expect(thick?.aMinus.x).toBeCloseTo((300 + 57 * Math.cos(lean)) / Math.sin(lean), 6)
    expect(thick?.aMinus.y).toBeCloseTo(57, 6)
  })
})

describe('a footprint with only some corners together', () => {
  it('is not a footprint of one point', () => {
    const [one, other] = [at(0, 0), at(100, 0)]

    expect(isPointFootprint({ aPlus: one, aMinus: one, bPlus: other, bMinus: other })).toBe(false)
    expect(isPointFootprint({ aPlus: one, aMinus: one, bPlus: one, bMinus: other })).toBe(false)
  })
})
