import { describe, expect, it } from 'vitest'
import type { PlacedPlanPrimitive } from '../../core'
import { drawPlanPrimitiveEmphasis } from './draw-plan-primitive-emphasis'
import { recordingContext } from './draw-plan-test-fixtures'
import { PLAN_INK_EMPHASIS, PLAN_INK_WIDTH } from './plan-ink'
import { HIDDEN_LINE_DASH_PX } from './plan-primitive-inks'
import { DEFAULT_PLAN_SCALE } from './viewport'

const VIEWPORT = { scale: DEFAULT_PLAN_SCALE }
const SELECTION_COLOR = 'marker:selection'

const STACK_OUTLINE: PlacedPlanPrimitive = {
  nodeId: 'chimney:stack:ground',
  primitive: {
    shape: 'polygon',
    points: [
      { x: 0, y: 0 },
      { x: 600, y: 0 },
      { x: 600, y: 400 },
      { x: 0, y: 400 },
    ],
    layer: 'atWalls',
    style: { fill: 'cutFill', stroke: 'outline' },
  },
}

const ROOF_RIDGE: PlacedPlanPrimitive = {
  nodeId: 'roof:main',
  primitive: {
    shape: 'polyline',
    points: [
      { x: 0, y: 2000 },
      { x: 5000, y: 2000 },
    ],
    layer: 'aboveWalls',
    style: { stroke: 'hiddenLine', dash: 'hidden' },
  },
}

function emphasized(primitives: readonly PlacedPlanPrimitive[]) {
  const recorder = recordingContext()
  drawPlanPrimitiveEmphasis(recorder.ctx, {
    primitives,
    color: SELECTION_COLOR,
    viewport: VIEWPORT,
  })
  return recorder
}

describe('drawPlanPrimitiveEmphasis', () => {
  it('strokes a closed outline once, in the emphasis color, a step heavier than its layer', () => {
    const recorder = emphasized([STACK_OUTLINE])

    expect(recorder.strokes).toEqual([
      { style: SELECTION_COLOR, width: PLAN_INK_WIDTH.cut + PLAN_INK_EMPHASIS },
    ])
    expect(recorder.ops).toContain('closePath')
  })

  it('does not fill the outline again', () => {
    const recorder = emphasized([STACK_OUTLINE])

    expect(recorder.fills).toEqual([])
  })

  it('strokes the lines of a dashed primitive in the emphasis color and keeps their dash', () => {
    const recorder = emphasized([ROOF_RIDGE])

    expect(recorder.strokes).toEqual([
      { style: SELECTION_COLOR, width: PLAN_INK_WIDTH.annotation + PLAN_INK_EMPHASIS },
    ])
    expect(recorder.strokeDashes).toEqual([[...HIDDEN_LINE_DASH_PX]])
  })

  it('draws nothing for an empty list', () => {
    expect(emphasized([]).ops).toEqual([])
  })
})
