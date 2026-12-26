import { describe, expect, it } from 'vitest'
import { DEFAULT_METRIC_PREFERENCES, deriveSceneGraph, type Point } from '../../core'
import {
  floorWithWalls,
  GROUND,
  projectOf,
  wallsAround,
} from '../../core/scene/room-cut-test-support'
import { drawPlan } from './draw-plan'
import { recordingContext } from './draw-plan-test-fixtures'
import { worldToScreen, type Viewport } from './viewport'

const VIEWPORT: Viewport = { scale: 0.1 }
const L_OUTLINE: Point[] = [
  { x: 0, y: 0 },
  { x: 6000, y: 0 },
  { x: 6000, y: 1200 },
  { x: 1200, y: 1200 },
  { x: 1200, y: 6000 },
  { x: 0, y: 6000 },
]
const ANCHOR_IN_THE_LONG_ARM: Point = { x: 600, y: 3543 }

describe('the plan label of an L-shaped room', () => {
  it('is painted inside the long arm, not in the notch', () => {
    const walls = wallsAround('ell', L_OUTLINE)
    const graph = deriveSceneGraph(projectOf([floorWithWalls(GROUND, 0, walls)]))
    const recorder = recordingContext()

    drawPlan(recorder.ctx, {
      walls: graph.walls,
      rooms: graph.rooms,
      viewport: VIEWPORT,
      width: 800,
      height: 600,
      selectedIds: new Set<string>(),
      roomLabels: { preferences: DEFAULT_METRIC_PREFERENCES },
    })

    const [label, ...others] = recorder.texts
    const expected = worldToScreen(ANCHOR_IN_THE_LONG_ARM, VIEWPORT)
    expect(others).toEqual([])
    expect(label?.x).toBeCloseTo(expected.x)
    expect(label?.y).toBeCloseTo(expected.y)
  })
})
