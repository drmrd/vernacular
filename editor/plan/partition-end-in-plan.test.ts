import { describe, expect, it } from 'vitest'

import { linePath, type Point, type WallSceneNode } from '../../core'
import { at, partitionEndingAt } from '../../core/topology/partition-end-test-support'
import { drawPlan } from './draw-plan'
import { recordingContext, sampleWall } from './draw-plan-test-fixtures'
import { DEFAULT_PLAN_PALETTE } from './plan-palette'
import { screenToWorld } from './viewport'

const VIEWPORT = { scale: 0.1, offset: { x: 600, y: 400 } }
const JUNCTION_REACH_MM = 400

const nodesEndingAt = (end: number): WallSceneNode[] =>
  partitionEndingAt(at(0, end)).map((wall) => ({
    ...sampleWall,
    id: `wall:${wall.id}`,
    path: linePath(wall.start, wall.end),
    thickness: wall.thickness,
  }))

/** The straight strokes of the plan in the wall color, in plan millimeters. */
function wallStrokes(end: number): [Point, Point][] {
  const recorder = recordingContext()
  drawPlan(recorder.ctx, {
    walls: nodesEndingAt(end),
    viewport: VIEWPORT,
    width: 1200,
    height: 800,
    selectedIds: new Set(),
  })
  const inPlan = ([x, y]: [number, number]): Point => {
    const point = screenToWorld({ x, y }, VIEWPORT)
    return { x: Math.round(point.x), y: Math.round(point.y) }
  }
  return recorder.segments
    .filter((segment) => segment.style === DEFAULT_PLAN_PALETTE.wall)
    .map(({ from, to }): [Point, Point] => [inPlan(from), inPlan(to)])
    .filter(([from, to]) => from.x !== to.x || from.y !== to.y)
}

const nearJunction = ({ x, y }: Point) =>
  Math.abs(x) <= JUNCTION_REACH_MM && Math.abs(y) <= JUNCTION_REACH_MM

describe('the plan of a partition that ends inside a wall', () => {
  it.each([0, 20, 100, 150])(
    'strokes the far face whole and no short tick when it ends %s mm past the center line',
    (end) => {
      const strokes = wallStrokes(end)

      const farFace = strokes
        .filter(([from, to]) => from.y === 150 && to.y === 150)
        .map(([from, to]) => [Math.min(from.x, to.x), Math.max(from.x, to.x)])
        .sort(([left = 0], [right = 0]) => left - right)
      expect(farFace).toEqual([
        [-4000, 0],
        [0, 4000],
      ])
      expect(strokes.filter(([from, to]) => nearJunction(from) && nearJunction(to))).toEqual([])
    },
  )
})
