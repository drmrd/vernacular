import { describe, expect, it } from 'vitest'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Point } from '../model/types'
import type { RoofPoint } from '../roof/roof-body'
import { planArea } from '../roof/roof-samples-test-support'
import { wallTopOver } from './wall-top'

type Parts = readonly (readonly RoofPoint[])[]

const FLAT = 2400
const DIGITS = 2
const EDGE_SLACK = 0.01

/** A counterclockwise rectangle from `low` to `high`. */
function rectangle(low: Point, high: Point): Point[] {
  return [low, { x: high.x, y: low.y }, high, { x: low.x, y: high.y }]
}

/** A wall 1000 long and 100 thick, its center line on y = 0. */
const WALL = rectangle({ x: 0, y: -50 }, { x: 1000, y: 50 })

const SAMPLES = [137, 463, 713, 911].flatMap((x) => [
  { x, y: -31 },
  { x, y: 19 },
])

function levelPiece(height: number, fromX: number, toX: number): RoofPoint[] {
  return rectangle({ x: fromX, y: -200 }, { x: toX, y: 200 }).map((at) => ({ ...at, height }))
}

/** A plane through FLAT on the center line that rises 1 in 2 toward +y. */
const EAVE: RoofPoint[] = [
  { x: -100, y: -200, height: 2300 },
  { x: 1100, y: -200, height: 2300 },
  { x: 1100, y: 200, height: 2500 },
  { x: -100, y: 200, height: 2500 },
]

/** The outer face at y = -50 drops by half of 50; from the center line inward the top is flat. */
const underTheEave = ({ y }: Point): number => (y < 0 ? FLAT + y / 2 : FLAT)

function turns(part: readonly Point[], at: (index: number) => Point): number[] {
  return part.map((from, index) => {
    const to = part[(index + 1) % part.length] as Point
    const next = at(index)
    return (to.x - from.x) * (next.y - from.y) - (to.y - from.y) * (next.x - from.x)
  })
}

function allOneWay(values: readonly number[], slack: number): boolean {
  return values.every((v) => v >= -slack) || values.every((v) => v <= slack)
}

function isConvex(part: readonly Point[]): boolean {
  return allOneWay(
    turns(part, (index) => part[(index + 2) % part.length] as Point),
    EDGE_SLACK,
  )
}

function holds(part: readonly Point[], point: Point): boolean {
  return allOneWay(
    turns(part, () => point),
    0,
  )
}

function middleOf(part: readonly Point[]): Point {
  const sum = part.reduce((total, { x, y }) => ({ x: total.x + x, y: total.y + y }), { x: 0, y: 0 })
  return { x: sum.x / part.length, y: sum.y / part.length }
}

/** The parts are convex, lie in the wall, and cover each bit of it once. */
function expectToTileTheWall(parts: Parts): void {
  const covered = parts.reduce((sum, part) => sum + planArea(part), 0)
  expect(covered).toBeCloseTo(planArea(WALL), 0)
  for (const sample of SAMPLES) {
    expect(parts.filter((part) => holds(part, sample))).toHaveLength(1)
  }
  for (const part of parts) expect(isConvex(part)).toBe(true)
  for (const { x, y } of parts.flat()) {
    expect(Math.abs(x - 500)).toBeLessThanOrEqual(500 + EDGE_SLACK)
    expect(Math.abs(y)).toBeLessThanOrEqual(50 + EDGE_SLACK)
  }
}

/** `middle` tells which side of a step a part is on. */
function expectCornerHeights(parts: Parts, topAt: (corner: Point, middle: Point) => number): void {
  for (const part of parts) {
    const middle = middleOf(part)
    for (const corner of part) {
      const where = `height at ${corner.x}, ${corner.y}`
      expect(corner.height, where).toBeCloseTo(topAt(corner, middle), DIGITS)
    }
  }
}

function expectNoPartAcross(parts: Parts, axis: 'x' | 'y', line: number): void {
  for (const part of parts) {
    const offsets = part.map((corner) => corner[axis] - line)
    expect(allOneWay(offsets, EDGE_SLACK), `a part crosses ${axis} = ${line}`).toBe(true)
  }
}

describe('the top over a piece of ground', () => {
  it('is one flat part equal to the ground when no piece lies over it', () => {
    const parts = wallTopOver(WALL, FLAT, [])

    expect(parts).toHaveLength(1)
    expect(parts[0]).toHaveLength(WALL.length)
    expect(parts[0]).toEqual(
      expect.arrayContaining(WALL.map((corner) => ({ ...corner, height: FLAT }))),
    )
  })

  it('follows a piece below the flat top and splits on the line where the piece crosses it', () => {
    const parts = wallTopOver(WALL, FLAT, [EAVE])

    expectToTileTheWall(parts)
    expectNoPartAcross(parts, 'y', 0)
    expectCornerHeights(parts, underTheEave)
  })

  it('steps up to the flat top where a piece ends partway over the ground', () => {
    const parts = wallTopOver(WALL, FLAT, [levelPiece(2300, 600, 1200)])

    expectToTileTheWall(parts)
    expectNoPartAcross(parts, 'x', 600)
    expectCornerHeights(parts, (_, middle) => (middle.x < 600 ? FLAT : 2300))
  })

  it('takes the lower piece where one level piece overlaps another', () => {
    const pieces = [levelPiece(2300, -100, 600), levelPiece(2200, 400, 1100)]

    const parts = wallTopOver(WALL, FLAT, pieces)

    expectToTileTheWall(parts)
    expectNoPartAcross(parts, 'x', 400)
    expectCornerHeights(parts, (_, middle) => (middle.x < 400 ? 2300 : 2200))
  })

  it('takes the lower of two sloped pieces on each side of the line where they cross', () => {
    // One rises from 2100 at x = 0 to 2300 at x = 1000, the other falls; they meet at x = 500.
    const ends = rectangle({ x: -100, y: -200 }, { x: 1100, y: 200 })
    const rising = ends.map((at) => ({ ...at, height: at.x < 0 ? 2080 : 2320 }))
    const falling = ends.map((at) => ({ ...at, height: at.x < 0 ? 2320 : 2080 }))

    const parts = wallTopOver(WALL, FLAT, [rising, falling])

    expectToTileTheWall(parts)
    expectNoPartAcross(parts, 'x', 500)
    expectCornerHeights(parts, ({ x }) => (x < 500 ? 2100 + x / 5 : 2300 - x / 5))
  })

  it('gives one layer for two equal pieces in one plane', () => {
    const copy = EAVE.map((corner) => ({ ...corner }))

    const parts = wallTopOver(WALL, FLAT, [EAVE, copy])

    expectToTileTheWall(parts)
    expectCornerHeights(parts, underTheEave)
  })

  it('cuts only for a piece more than the length tolerance below the flat top', () => {
    const within = levelPiece(FLAT - LENGTH_TOLERANCE_MM / 2, -100, 1100)
    const beyond = levelPiece(FLAT - 10 * LENGTH_TOLERANCE_MM, -100, 1100)

    const uncut: RoofPoint[] = wallTopOver(WALL, FLAT, [within]).flat()
    const cut: RoofPoint[] = wallTopOver(WALL, FLAT, [beyond]).flat()

    expect(uncut.map((corner) => corner.height)).toEqual(uncut.map(() => FLAT))
    expect(Math.max(...cut.map((corner) => corner.height))).toBeLessThan(FLAT)
  })
})
