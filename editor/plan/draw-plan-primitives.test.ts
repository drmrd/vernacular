import { describe, it, expect } from 'vitest'
import type { PlacedPlanPrimitive, PlanLayer, PlanStyle, Point } from '../../core'
import { drawPlanPrimitives } from './draw-plan-primitives'
import { recordingContext } from './draw-plan-test-fixtures'
import { PLAN_INK_WIDTH } from './plan-ink'
import { DEFAULT_PLAN_PALETTE, type PlanPalette } from './plan-palette'
import { PLAN_LAYER_INK_ROLE } from './plan-primitive-inks'
import { worldToScreen, type Viewport } from './viewport'

// A non-trivial scale and pan so the projection is observable rather than an identity map.
const VIEWPORT: Viewport = { scale: 0.05, offset: { x: 31, y: 47 } }

function markerPalette(prefix: string): PlanPalette {
  return Object.fromEntries(
    Object.keys(DEFAULT_PLAN_PALETTE).map((field) => [field, `${prefix}:${field}`]),
  ) as unknown as PlanPalette
}

const PALETTE = markerPalette('marker')

const TRIANGLE: readonly Point[] = [
  { x: 0, y: 0 },
  { x: 2000, y: 0 },
  { x: 1000, y: 1500 },
]

const OTHER_TRIANGLE: readonly Point[] = [
  { x: 5000, y: 5000 },
  { x: 7000, y: 5000 },
  { x: 6000, y: 6500 },
]

function polygon(
  points: readonly Point[],
  layer: PlanLayer,
  style: PlanStyle,
): PlacedPlanPrimitive {
  return { nodeId: 'node:a', primitive: { shape: 'polygon', points, layer, style } }
}

/** Records the stroke color and weight at the moment of each `stroke()` call. */
function drawn(primitives: readonly PlacedPlanPrimitive[], layer: PlanLayer, palette = PALETTE) {
  const recorder = recordingContext()
  const strokes: { style: string; width: number }[] = []
  const stroke = recorder.ctx.stroke
  recorder.ctx.stroke = () => {
    strokes.push({ style: String(recorder.ctx.strokeStyle), width: recorder.ctx.lineWidth })
    stroke()
  }
  drawPlanPrimitives(recorder.ctx, { primitives, layer, viewport: VIEWPORT, palette })
  return { ...recorder, strokes }
}

function pathPoints(recorder: ReturnType<typeof drawn>) {
  const { segments } = recorder
  return [segments[0].from, ...segments.map((segment) => segment.to)]
}

function screenPoints(points: readonly Point[]) {
  return points.map((point) => {
    const { x, y } = worldToScreen(point, VIEWPORT)
    return [x, y]
  })
}

describe('drawPlanPrimitives of a polygon', () => {
  it('fills and then strokes one closed path through its points in screen coordinates', () => {
    const recorder = drawn(
      [polygon(TRIANGLE, 'atWalls', { fill: 'cutFill', stroke: 'outline' })],
      'atWalls',
    )

    expect(pathPoints(recorder)).toEqual(screenPoints(TRIANGLE))
    expect(recorder.ops.filter((op) => op === 'beginPath')).toHaveLength(1)
    expect(recorder.ops.filter((op) => op === 'closePath')).toHaveLength(1)
    expect(recorder.ops.indexOf('fill')).toBeLessThan(recorder.ops.indexOf('stroke'))
    expect(recorder.fills).toEqual([PALETTE.poche])
    expect(recorder.strokes).toEqual([
      { style: PALETTE.wall, width: PLAN_INK_WIDTH[PLAN_LAYER_INK_ROLE.atWalls] },
    ])
  })

  it.each(['belowWalls', 'atWalls', 'aboveWalls', 'annotation'] as const)(
    'strokes a polygon of the %s layer at the weight of that layer',
    (layer) => {
      const recorder = drawn([polygon(TRIANGLE, layer, { stroke: 'outline' })], layer)

      expect(recorder.strokes.map((entry) => entry.width)).toEqual([
        PLAN_INK_WIDTH[PLAN_LAYER_INK_ROLE[layer]],
      ])
    },
  )

  it('does not fill a polygon that has only a stroke', () => {
    const recorder = drawn([polygon(TRIANGLE, 'atWalls', { stroke: 'outline' })], 'atWalls')

    expect(recorder.fills).toEqual([])
    expect(recorder.strokes).toHaveLength(1)
  })

  it('does not stroke a polygon that has only a fill', () => {
    const recorder = drawn([polygon(TRIANGLE, 'atWalls', { fill: 'cutFill' })], 'atWalls')

    expect(recorder.strokes).toEqual([])
    expect(recorder.fills).toEqual([PALETTE.poche])
  })

  it('keeps all sixteen points of a sixteen-point polygon', () => {
    const circle = Array.from({ length: 16 }, (_, index) => ({
      x: Math.round(1000 * Math.cos((index * Math.PI) / 8)),
      y: Math.round(1000 * Math.sin((index * Math.PI) / 8)),
    }))

    const recorder = drawn([polygon(circle, 'atWalls', { stroke: 'outline' })], 'atWalls')

    expect(pathPoints(recorder)).toEqual(screenPoints(circle))
    expect(pathPoints(recorder)).toHaveLength(16)
  })

  it('draws only the primitives of the layer asked for', () => {
    const recorder = drawn(
      [
        polygon(TRIANGLE, 'belowWalls', { stroke: 'outline' }),
        polygon(OTHER_TRIANGLE, 'atWalls', { stroke: 'outline' }),
      ],
      'atWalls',
    )

    expect(pathPoints(recorder)).toEqual(screenPoints(OTHER_TRIANGLE))
    expect(recorder.strokes).toHaveLength(1)
  })

  it('makes no call on the context when no primitive is in the layer', () => {
    const recorder = drawn(
      [polygon(TRIANGLE, 'belowWalls', { fill: 'cutFill', stroke: 'outline' })],
      'aboveWalls',
    )

    expect(recorder.ops).toEqual([])
  })

  it('takes its colors from the palette given', () => {
    const style: PlanStyle = { fill: 'cutFill', stroke: 'hiddenLine' }
    const other = markerPalette('other')

    const first = drawn([polygon(TRIANGLE, 'atWalls', style)], 'atWalls', PALETTE)
    const second = drawn([polygon(TRIANGLE, 'atWalls', style)], 'atWalls', other)

    expect(first.fills).toEqual([PALETTE.poche])
    expect(first.strokes[0].style).toBe(PALETTE.wall)
    expect(second.fills).toEqual([other.poche])
    expect(second.strokes[0].style).toBe(other.wall)
  })

  it('draws two polygons in the order given', () => {
    const recorder = drawn(
      [
        polygon(OTHER_TRIANGLE, 'atWalls', { stroke: 'outline' }),
        polygon(TRIANGLE, 'atWalls', { stroke: 'outline' }),
      ],
      'atWalls',
    )

    // The recorder's pen only moves on moveTo, so each segment's origin is its path's start.
    const starts = [...new Set(recorder.segments.map((segment) => segment.from))]
    expect(starts).toEqual(screenPoints([OTHER_TRIANGLE[0], TRIANGLE[0]]))
  })
})
