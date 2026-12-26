import { expect } from 'vitest'

import { segmentIntersection } from '../geometry/segment'
import { createWall } from '../model/factories'
import type { Point } from '../model/types'
import { junctionFills, type JunctionFill } from './junction-fill'
import { todaysGraphAndThickness } from './plan-geometry-test-support'

const WALL_LENGTH_MM = 3000
const STRAIGHT_ANGLE_DEGREES = 180

export const sortPoints = (points: Point[]): Point[] =>
  [...points].sort((p, q) => p.x - q.x || p.y - q.y)

export const near = (x: number, y: number): Point => ({
  x: expect.closeTo(x, 2) as number,
  y: expect.closeTo(y, 2) as number,
})

export const isSimplePolygon = (polygon: Point[]): boolean => {
  for (let i = 0; i < polygon.length; i += 1) {
    for (let j = i + 2; j < polygon.length; j += 1) {
      if (i === 0 && j === polygon.length - 1) continue // edges sharing the wrap vertex are adjacent
      const a1 = polygon[i] as Point
      const a2 = polygon[(i + 1) % polygon.length] as Point
      const b1 = polygon[j] as Point
      const b2 = polygon[(j + 1) % polygon.length] as Point
      if (segmentIntersection(a1, a2, b1, b2) !== null) return false
    }
  }
  return true
}

/** The fills where walls of one length leave the origin, each given as a thickness and a heading. */
export function fillsWhereWallsMeet(
  walls: readonly (readonly [thickness: number, degrees: number])[],
): JunctionFill[] {
  const { graph, thicknessByEdge } = todaysGraphAndThickness(
    walls.map(([thickness, degrees], index) => {
      const angle = (degrees * Math.PI) / STRAIGHT_ANGLE_DEGREES
      const far = { x: WALL_LENGTH_MM * Math.cos(angle), y: WALL_LENGTH_MM * Math.sin(angle) }
      return createWall({ x: 0, y: 0 }, far, { id: `wall-${index}`, thickness })
    }),
  )
  return junctionFills(graph, thicknessByEdge)
}
