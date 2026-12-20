import { describe, expect, it } from 'vitest'
import { pointInPolygon } from '../geometry/polygon'
import type { Porch } from '../model/porch'
import type { Point } from '../model/types'
import { porchCeiling } from './porch-beam-ceiling'
import { porchArea, porchDeck } from './porch-deck'
import {
  entryBayPorch,
  insideCornerPorch,
  threeSidedPorch,
  wrapAroundPorch,
} from './porch-inside-corner-samples-test-support'
import { porchLevels } from './porch-levels'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from './porch-samples-test-support'

const AREA_TOLERANCE_MM2 = 1

const CASES: readonly (readonly [string, () => Porch, number])[] = [
  [
    'the wrap-around porch, 12000 by 2000 along the south and 6000 by 2000 up the west',
    wrapAroundPorch,
    36_000_000,
  ],
  [
    'the porch around three sides, 14000 by 8000 less the house of 10000 by 6000',
    threeSidedPorch,
    52_000_000,
  ],
  [
    'the porch in the angle of a house, 5000 by 2000 and 2000 by 2000',
    insideCornerPorch,
    14_000_000,
  ],
  ['the porch with an entry bay, 8000 by 2000 and 2000 by 1500', entryBayPorch, 19_000_000],
]

function turn([a, b, c]: readonly [Point, Point, Point]): number {
  return (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x)
}

/** Every corner turns left, so the part is convex and runs counterclockwise. */
function isConvexAndCounterclockwise(part: readonly Point[]): boolean {
  return (
    part.length >= 3 &&
    part.every(
      (corner, index) =>
        turn([corner, part[(index + 1) % part.length]!, part[(index + 2) % part.length]!]) >= 0,
    )
  )
}

function signedAreaOf(part: readonly Point[]): number {
  return (
    part.reduce((sum, a, index) => {
      const b = part[(index + 1) % part.length]!
      return sum + (a.x * b.y - b.x * a.y)
    }, 0) / 2
  )
}

function centerOf(part: readonly Point[]): Point {
  return {
    x: part.reduce((sum, corner) => sum + corner.x, 0) / part.length,
    y: part.reduce((sum, corner) => sum + corner.y, 0) / part.length,
  }
}

function deckOf(porch: Porch) {
  return porchDeck(porch, porchLevels(porch, SAMPLE_PORCH_CONTEXT))
}

function ceilingOf(porch: Porch) {
  const ceiling = porchCeiling(porch, porchLevels(porch, SAMPLE_PORCH_CONTEXT))
  if (ceiling === undefined) throw new Error('the sample porch has a roof')
  return ceiling
}

describe('the deck and the ceiling of a rectangular porch', () => {
  it('are each one part, the outline itself', () => {
    expect(deckOf(samplePorch()).parts).toStrictEqual([deckOf(samplePorch()).outline])
    expect(ceilingOf(samplePorch()).parts).toStrictEqual([ceilingOf(samplePorch()).outline])
  })
})

describe.each(CASES)('the deck and the ceiling of %s', (_name, porchOf, areaMm2) => {
  const faces: readonly (readonly [string, { outline: Point[]; parts: Point[][] }])[] = [
    ['deck', deckOf(porchOf())],
    ['ceiling', ceilingOf(porchOf())],
  ]

  it('keep the corners of the outline of the porch as their outline', () => {
    const corners = deckOf(porchOf()).outline
    for (const [, face] of faces) expect(face.outline).toStrictEqual(corners)
  })

  it.each(faces)('split the %s into convex parts that run counterclockwise', (_face, { parts }) => {
    expect(parts.length).toBeGreaterThan(1)
    for (const part of parts) {
      expect(isConvexAndCounterclockwise(part)).toBe(true)
      expect(signedAreaOf(part)).toBeGreaterThan(0)
    }
  })

  it.each(faces)(
    'split the %s into parts whose areas add up to the area of the porch',
    (_face, { parts }) => {
      const total = parts.reduce((sum, part) => sum + signedAreaOf(part), 0)

      expect(Math.abs(total - areaMm2)).toBeLessThan(AREA_TOLERANCE_MM2)
      expect(Math.abs(porchArea(porchOf()) - areaMm2)).toBeLessThan(AREA_TOLERANCE_MM2)
    },
  )

  it.each(faces)('keep every part of the %s inside the outline', (_face, { outline, parts }) => {
    for (const part of parts) expect(pointInPolygon(centerOf(part), outline)).toBe(true)
  })
})
