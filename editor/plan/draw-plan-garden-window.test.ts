import { describe, expect, it } from 'vitest'
import { deriveSceneGraph, type Opening, type Point } from '../../core'
import {
  houseFloor,
  houseProject,
  HOUSE_WALL_THICKNESS_MM,
} from '../../core/bay/bay-house-test-support'
import { createOpening } from '../../core/model/factories'
import { drawPlan } from './draw-plan'
import { recordingContext } from './draw-plan-test-fixtures'
import { toDrawableOpenings } from './drawable-openings'
import { createPlanWallGraphMemo } from './plan-wall-graph'
import { screenToWorld } from './viewport'

const WINDOW_CENTER_MM = 4000
const WINDOW_WIDTH_MM = 900
const DEFAULT_PROJECTION_MM = 350
const DEEP_PROJECTION_MM = 500
const OUTER_FACE_MM = -HOUSE_WALL_THICKNESS_MM / 2
const TOLERANCE_DIGITS = 3
const VIEWPORT = { scale: 1, offset: { x: 1000, y: 7000 } }

function windowOf(type: string, projection?: number): Opening {
  return {
    ...createOpening({
      id: 'window-1',
      type,
      hostWallId: 'south',
      position: WINDOW_CENTER_MM,
      width: WINDOW_WIDTH_MM,
    }),
    ...(projection === undefined ? {} : { projection }),
  }
}

/** Every point of every path that the plan canvas strokes or fills, in plan millimeters. */
function paintedPoints(opening: Opening): Point[] {
  const graph = deriveSceneGraph(houseProject(houseFloor([], { openings: [opening] })))
  const recorder = recordingContext()
  drawPlan(recorder.ctx, {
    walls: graph.walls,
    openings: toDrawableOpenings(graph.openings, new Set()),
    viewport: VIEWPORT,
    width: 10000,
    height: 8000,
    selectedIds: new Set(),
    wallGraphFor: createPlanWallGraphMemo(),
  })
  return recorder.paintedPaths
    .flatMap(({ rings }) => rings.flat())
    .map(([x, y]) => screenToWorld({ x, y }, VIEWPORT))
}

/** The points that lie outside the south wall, beyond its outer face. */
function pointsBeyondTheWall(opening: Opening): Point[] {
  return paintedPoints(opening).filter(({ y }) => y < OUTER_FACE_MM - 1)
}

function farthestOutMm(opening: Opening): number {
  return Math.min(...pointsBeyondTheWall(opening).map(({ y }) => y), OUTER_FACE_MM)
}

describe('the plan canvas symbol of a garden window', () => {
  it('draws the box of the default projection of its type outside the outer face of the wall', () => {
    expect(farthestOutMm(windowOf('garden-window'))).toBeCloseTo(
      OUTER_FACE_MM - DEFAULT_PROJECTION_MM,
      TOLERANCE_DIGITS,
    )
  })

  it('draws the box as deep as the stored projection', () => {
    expect(farthestOutMm(windowOf('garden-window', DEEP_PROJECTION_MM))).toBeCloseTo(
      OUTER_FACE_MM - DEEP_PROJECTION_MM,
      TOLERANCE_DIGITS,
    )
  })

  it('draws the box across the width of the window and no wider', () => {
    const xs = pointsBeyondTheWall(windowOf('garden-window')).map(({ x }) => x)

    expect(xs.length).toBeGreaterThan(0)
    expect(Math.min(...xs)).toBeCloseTo(WINDOW_CENTER_MM - WINDOW_WIDTH_MM / 2, TOLERANCE_DIGITS)
    expect(Math.max(...xs)).toBeCloseTo(WINDOW_CENTER_MM + WINDOW_WIDTH_MM / 2, TOLERANCE_DIGITS)
  })

  it('draws nothing beyond the wall for a window of a type that does not project', () => {
    expect(pointsBeyondTheWall(windowOf('double-hung-window', DEEP_PROJECTION_MM))).toEqual([])
  })
})
