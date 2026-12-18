import { describe, expect, it } from 'vitest'
import { pointInPolygon } from '../geometry/polygon'
import { createWall } from '../model/factories'
import type { Point, Wall } from '../model/types'
import { wallNetworkFor } from '../topology/wall-network-memo'
import { wallFaceLines, type WallFaceLine } from './wall-face-lines'

const EAST_MM = 8000
const NORTH_MM = 6000
const THICKNESS_MM = 200
const HALF_THICKNESS_MM = 100
const PROBE_MM = 10
const FREE_WALL_LENGTH_MM = 4000

function closedRectangle(): Wall[] {
  const corners: Point[] = [
    { x: 0, y: 0 },
    { x: EAST_MM, y: 0 },
    { x: EAST_MM, y: NORTH_MM },
    { x: 0, y: NORTH_MM },
  ]
  return corners.map((corner, index) =>
    createWall(corner, corners[(index + 1) % corners.length]!, {
      id: `wall-${index}`,
      thickness: THICKNESS_MM,
    }),
  )
}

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
    expect(wallFaceLines(closedRectangle())).toHaveLength(8)
  })

  it('runs the south wall faces between the mitered corners, the positive face on the room side', () => {
    const lines = wallFaceLines(closedRectangle())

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
    const walls = closedRectangle()
    const bodies = wallBodies(walls)

    for (const { start, end } of wallFaceLines(walls)) {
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

    const lines = wallFaceLines([wall])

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
    expect(wallFaceLines([])).toEqual([])
  })
})
