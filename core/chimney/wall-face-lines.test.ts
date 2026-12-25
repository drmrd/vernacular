import { describe, expect, it } from 'vitest'
import { pointInPolygon } from '../geometry/polygon'
import { createWall } from '../model/factories'
import type { Point, Wall } from '../model/types'
import { at, partitionEndingAt } from '../topology/partition-end-test-support'
import { wallNetworkFor } from '../topology/wall-network-memo'
import {
  closedRectangleWalls,
  RECTANGLE_EAST_MM as EAST_MM,
  WALL_THICKNESS_MM as THICKNESS_MM,
  floorOf,
} from './chimney-wall-test-support'
import { wallFaceLines, type WallFaceLine } from './wall-face-lines'

const HALF_THICKNESS_MM = 100
const PROBE_MM = 10
const FREE_WALL_LENGTH_MM = 4000

function lineBetween(
  lines: readonly WallFaceLine[],
  start: Point,
  end: Point,
): WallFaceLine | undefined {
  const near = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y) < 1e-6
  return lines.find((line) => near(line.start, start) && near(line.end, end))
}

function wallBodies(walls: readonly Wall[]): Point[][] {
  return wallNetworkFor(walls).footprints.map((f) => [f.aPlus, f.bPlus, f.bMinus, f.aMinus])
}

function insideSomeWall(point: Point, bodies: readonly Point[][]): boolean {
  return bodies.some((body) => pointInPolygon(point, body))
}

describe('wallFaceLines', () => {
  it('lists the inner and outer long face of every wall of a closed rectangle, and no end caps', () => {
    expect(wallFaceLines(floorOf(closedRectangleWalls()))).toHaveLength(8)
  })

  it('runs the south wall faces between the mitered corners, the positive face on the room side', () => {
    const lines = wallFaceLines(floorOf(closedRectangleWalls()))

    const positive = lineBetween(
      lines,
      { x: HALF_THICKNESS_MM, y: HALF_THICKNESS_MM },
      { x: EAST_MM - HALF_THICKNESS_MM, y: HALF_THICKNESS_MM },
    )
    const negative = lineBetween(
      lines,
      { x: EAST_MM + HALF_THICKNESS_MM, y: -HALF_THICKNESS_MM },
      { x: -HALF_THICKNESS_MM, y: -HALF_THICKNESS_MM },
    )

    expect(positive?.positiveSide).toBe(true)
    expect(negative?.positiveSide).toBe(false)
  })

  it('keeps the wall body on the right of every line and the open side on its left', () => {
    const walls = closedRectangleWalls()
    const bodies = wallBodies(walls)

    for (const { start, end } of wallFaceLines(floorOf(walls))) {
      const middle = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 }
      const length = Math.hypot(end.x - start.x, end.y - start.y)
      const dx = (end.x - start.x) / length
      const dy = (end.y - start.y) / length
      const left = { x: middle.x - dy * PROBE_MM, y: middle.y + dx * PROBE_MM }
      const right = { x: middle.x + dy * PROBE_MM, y: middle.y - dx * PROBE_MM }

      expect(insideSomeWall(left, bodies)).toBe(false)
      expect(insideSomeWall(right, bodies)).toBe(true)
    }
  })

  it('gives a single free wall one line for each side, each the length of the wall', () => {
    const wall = createWall(
      { x: 0, y: 0 },
      { x: FREE_WALL_LENGTH_MM, y: 0 },
      { id: 'free', thickness: THICKNESS_MM },
    )

    const lines = wallFaceLines(floorOf([wall]))

    expect(lines).toHaveLength(2)
    expect(
      lineBetween(
        lines,
        { x: 0, y: HALF_THICKNESS_MM },
        { x: FREE_WALL_LENGTH_MM, y: HALF_THICKNESS_MM },
      )?.positiveSide,
    ).toBe(true)
    expect(
      lineBetween(
        lines,
        { x: FREE_WALL_LENGTH_MM, y: -HALF_THICKNESS_MM },
        { x: 0, y: -HALF_THICKNESS_MM },
      )?.positiveSide,
    ).toBe(false)
  })

  it('gives no lines when there are no walls', () => {
    expect(wallFaceLines(floorOf([]))).toEqual([])
  })
})

/** Each line as text, sorted, so that the order of the edges does not count. */
function lineKeys(lines: readonly WallFaceLine[]): string[] {
  const key = ({ x, y }: Point) => `(${Math.round(x)}, ${Math.round(y)})`
  return lines.map((line) => `${key(line.start)} ${key(line.end)} ${line.positiveSide}`).sort()
}

describe('wallFaceLines where a partition ends inside a wall', () => {
  it.each([20, 100, 150])(
    'lists the lines of a tee for a partition that ends %s mm past the center line',
    (end) => {
      const tee = lineKeys(wallFaceLines(floorOf(partitionEndingAt(at(0, 0)))))

      expect(tee).toHaveLength(6)
      expect(lineKeys(wallFaceLines(floorOf(partitionEndingAt(at(0, end)))))).toEqual(tee)
    },
  )
})
