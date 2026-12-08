import { describe, it, expect } from 'vitest'
import { drawStair } from './draw-stair'
import { recordingContext } from './draw-plan-test-fixtures'
import { PLAN_INK_WIDTH } from './plan-ink'
import { DEFAULT_PLAN_PALETTE } from './plan-palette'
import type { Viewport } from './viewport'
import type { StairSceneNode } from '../../core'
import { sceneNode } from '../../core/scene/scene-node-test-support'

// A non-trivial scale and pan so the projection is observable rather than an
// identity map, mirroring the underlay and opening draw tests.
const VIEWPORT: Viewport = { scale: 0.05, offset: { x: 31, y: 47 } }
const RENDER = { viewport: VIEWPORT, palette: DEFAULT_PLAN_PALETTE }

// A straight stair: a 1000 by 3000 mm footprint anchored at the world origin,
// connecting floor f1 to the well opening on floor f2, with no rotation.
const node: StairSceneNode = sceneNode<StairSceneNode>({
  id: 'stair:s1',
  kind: 'stair',
  floorId: 'f1',
  wellFloorId: 'f2',
  runType: 'straight',
  position: { x: 0, y: 0 },
  width: 1000,
  length: 3000,
  rotation: 0,
})

function countOp(ops: readonly string[], name: string): number {
  return ops.filter((op) => op === name).length
}

describe('drawStair', () => {
  it('strokes the footprint outline and starts at least one run line through the viewport', () => {
    const recorder = recordingContext()

    drawStair(recorder.ctx, node, RENDER)

    // The footprint outline is stroked at least once.
    expect(countOp(recorder.ops, 'stroke')).toBeGreaterThanOrEqual(1)
    // At least one path is started for the outline or a tread/arrow run line.
    expect(countOp(recorder.ops, 'moveTo')).toBeGreaterThanOrEqual(1)
  })

  it('strokes ink at the fixture weight, the medium role in the plan ink hierarchy', () => {
    const recorder = recordingContext()

    drawStair(recorder.ctx, node, RENDER)

    expect(recorder.ctx.lineWidth).toBe(PLAN_INK_WIDTH.fixture)
  })

  it('emits an extra highlight stroke when the stair is selected', () => {
    const plainRecorder = recordingContext()
    const selectedRecorder = recordingContext()

    drawStair(plainRecorder.ctx, node, RENDER)
    drawStair(selectedRecorder.ctx, node, { ...RENDER, selected: true })

    expect(countOp(selectedRecorder.ops, 'stroke')).toBeGreaterThan(
      countOp(plainRecorder.ops, 'stroke'),
    )
  })

  it('strokes the selection outline at two pixels', () => {
    const recorder = recordingContext()

    drawStair(recorder.ctx, node, { ...RENDER, selected: true })

    // A bare number, not an ink-table expression: this pins the painted width.
    // The outline is the last stroke a selected run paints.
    expect(recorder.ctx.lineWidth).toBe(2)
  })

  it('leaves the selection highlight in the palette selection color', () => {
    const recorder = recordingContext()

    drawStair(recorder.ctx, node, { ...RENDER, selected: true })

    expect(recorder.ctx.strokeStyle).toBe(DEFAULT_PLAN_PALETTE.selection)
  })
})
