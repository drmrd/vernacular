import { describe, expect, it } from 'vitest'
import { pointInPolygon, type Point, type WallSceneNode } from '../../core'
import {
  SAMPLE_BAY_INNER_CORNERS,
  SAMPLE_BAY_OUTER_CORNERS,
} from '../../core/bay/bay-house-test-support'
import { bayHouseWallNodes, frontWindowNode } from '../../core/bay/bay-scene-nodes-test-support'
import { drawPlan } from './draw-plan'
import { recordingContext } from './draw-plan-test-fixtures'
import { toDrawableOpenings } from './drawable-openings'
import { DEFAULT_PLAN_PALETTE } from './plan-palette'
import { createPlanWallGraphMemo } from './plan-wall-graph'
import { screenToWorld } from './viewport'

const VIEWPORT = { scale: 1, offset: { x: 1000, y: 7000 } }

/** What the plan paints of these walls, with the rings of the solid parts in plan millimeters. */
function paintedWalls(walls: WallSceneNode[]) {
  const recorder = recordingContext()
  drawPlan(recorder.ctx, {
    walls,
    openings: toDrawableOpenings([frontWindowNode()], new Set()),
    viewport: VIEWPORT,
    width: 10000,
    height: 8000,
    selectedIds: new Set(),
    wallGraphFor: createPlanWallGraphMemo(),
  })
  const inPlan = ([x, y]: [number, number]) => screenToWorld({ x, y }, VIEWPORT)
  const solidParts = recorder.paintedPaths
    .filter(({ paint, style }) => paint === 'fill' && style === DEFAULT_PLAN_PALETTE.poche)
    .flatMap(({ rings }) => rings.map((ring) => ring.map(inPlan)))
  const faceLines = recorder.segments
    .filter(({ style }) => style === DEFAULT_PLAN_PALETTE.wall)
    .map(({ from, to }) => ({ from: inPlan(from), to: inPlan(to) }))
  return { solidParts, faceLines }
}

function isSolidAt(solidParts: readonly Point[][], point: Point): boolean {
  return solidParts.some((ring) => pointInPolygon(point, ring))
}

function cornersAt(solidParts: readonly Point[][], corner: Point): number {
  return solidParts
    .flat()
    .filter((point) => Math.hypot(point.x - corner.x, point.y - corner.y) < 0.01).length
}

describe('drawPlan on a wall with a bay', () => {
  it('paints no wall across the open stretch, and solid wall on each side of it', () => {
    const { solidParts } = paintedWalls(bayHouseWallNodes())

    for (const x of [2900, 4000, 5100]) {
      expect(isSolidAt(solidParts, { x, y: 20 }), `open at ${x}`).toBe(false)
    }
    for (const x of [1400, 2700, 5300, 6600]) {
      expect(isSolidAt(solidParts, { x, y: 20 }), `solid at ${x}`).toBe(true)
    }
  })

  it('draws no face line of the wall across the open stretch', () => {
    const { faceLines } = paintedWalls(bayHouseWallNodes())

    const crossing = faceLines.filter(
      ({ from, to }) =>
        Math.abs(from.y) <= 75.01 &&
        Math.abs(to.y) <= 75.01 &&
        Math.min(from.x, to.x) < 3500 &&
        Math.max(from.x, to.x) > 4500,
    )
    expect(faceLines.length).toBeGreaterThan(0)
    expect(crossing).toEqual([])
  })

  it('miters each end facet into the wall at one inner and one outer corner', () => {
    const { solidParts } = paintedWalls(bayHouseWallNodes())

    for (const corner of [
      SAMPLE_BAY_INNER_CORNERS[0]!,
      SAMPLE_BAY_INNER_CORNERS[3]!,
      SAMPLE_BAY_OUTER_CORNERS[0]!,
      SAMPLE_BAY_OUTER_CORNERS[3]!,
    ]) {
      // The piece of the wall and the facet share the corner.
      expect(cornersAt(solidParts, corner), `the corner at ${Math.round(corner.x)}`).toBe(2)
    }
  })

  it('breaks the front facet at its window', () => {
    const { solidParts } = paintedWalls(bayHouseWallNodes())

    expect(isSolidAt(solidParts, { x: 4000, y: -600 })).toBe(false)
    expect(isSolidAt(solidParts, { x: 3500, y: -600 })).toBe(true)
    expect(isSolidAt(solidParts, { x: 4500, y: -600 })).toBe(true)
  })
})
