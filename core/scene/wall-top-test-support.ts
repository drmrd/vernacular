import { expect } from 'vitest'
import type { Point } from '../model/types'
import type { RoofPoint } from '../roof/roof-body'
import { planArea } from '../roof/roof-samples-test-support'

export type Parts = readonly (readonly RoofPoint[])[]

export const FLAT = 2400
export const EDGE_SLACK = 0.01
const DIGITS = 2

/** A counterclockwise rectangle from `low` to `high`. */
export function rectangle(low: Point, high: Point): Point[] {
  return [low, { x: high.x, y: low.y }, high, { x: low.x, y: high.y }]
}

const WALL_LENGTH = 1000
const HALF_THICKNESS = 50

/** A wall 1000 long and 100 thick, its center line on y = 0. */
export const WALL = rectangle({ x: 0, y: -HALF_THICKNESS }, { x: WALL_LENGTH, y: HALF_THICKNESS })

const SAMPLE_COLUMNS = [{ x: 137 }, { x: 463 }, { x: 713 }, { x: 911 }]

export const WALL_SAMPLES: readonly Point[] = SAMPLE_COLUMNS.flatMap(({ x }) => [
  { x, y: -31 },
  { x, y: 19 },
])

export function levelPiece(height: number, fromX: number, toX: number): RoofPoint[] {
  return rectangle({ x: fromX, y: -200 }, { x: toX, y: 200 }).map((at) => ({ ...at, height }))
}

/** A plane through FLAT on the center line that rises 1 in 2 toward +y. */
export const EAVE: RoofPoint[] = [
  { x: -100, y: -200, height: 2300 },
  { x: 1100, y: -200, height: 2300 },
  { x: 1100, y: 200, height: 2500 },
  { x: -100, y: 200, height: 2500 },
]

/** The outer face at y = -50 drops by half of 50; from the center line inward the top is flat. */
export const underTheEave = ({ y }: Point): number => (y < 0 ? FLAT + y / 2 : FLAT)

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

function isConvexAndCounterclockwise(part: readonly Point[]): boolean {
  return turns(part, (index) => part[(index + 2) % part.length] as Point).every(
    (turn) => turn >= -EDGE_SLACK,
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

/** The parts are convex, counterclockwise, and cover each bit of the ground once. */
export function expectToTile(parts: Parts, ground: Point[], samples: readonly Point[]): void {
  const covered = parts.reduce((sum, part) => sum + planArea(part), 0)
  expect(covered).toBeCloseTo(planArea(ground), 0)
  for (const sample of samples) {
    expect(parts.filter((part) => holds(part, sample))).toHaveLength(1)
  }
  for (const part of parts) expect(isConvexAndCounterclockwise(part)).toBe(true)
}

export function expectToTileTheWall(parts: Parts): void {
  expectToTile(parts, WALL, WALL_SAMPLES)
  for (const { x, y } of parts.flat()) {
    expect(Math.abs(x - WALL_LENGTH / 2)).toBeLessThanOrEqual(WALL_LENGTH / 2 + EDGE_SLACK)
    expect(Math.abs(y)).toBeLessThanOrEqual(HALF_THICKNESS + EDGE_SLACK)
  }
}

/** `middle` tells which side of a step a part is on. */
export function expectCornerHeights(
  parts: Parts,
  topAt: (corner: Point, middle: Point) => number,
): void {
  for (const part of parts) {
    const middle = middleOf(part)
    for (const corner of part) {
      const where = `height at ${corner.x}, ${corner.y}`
      expect(corner.height, where).toBeCloseTo(topAt(corner, middle), DIGITS)
    }
  }
}

/** `offset` is signed: which side of the line a corner lies on. */
export function expectNoPartAcross(parts: Parts, offset: (corner: Point) => number): void {
  for (const part of parts) {
    const offsets = part.map(offset)
    expect(allOneWay(offsets, EDGE_SLACK), `a part crosses the line: ${offsets.join(', ')}`).toBe(
      true,
    )
  }
}

/** Exact, with no tolerance, since a caller tells a flat part from a cut one by it. */
export function expectFlatOrCut(parts: Parts): void {
  for (const part of parts) {
    const heights = part.map((corner) => corner.height)
    const flat = heights.every((height) => height === FLAT)
    const cut = heights.every((height) => height <= FLAT) && heights.some((height) => height < FLAT)
    expect(flat || cut, `heights ${heights.join(', ')}`).toBe(true)
  }
}
