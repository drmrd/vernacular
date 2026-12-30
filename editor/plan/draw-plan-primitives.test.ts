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

function drawn(primitives: readonly PlacedPlanPrimitive[], layer: PlanLayer, palette = PALETTE) {
  const recorder = recordingContext()
  drawPlanPrimitives(recorder.ctx, { primitives, layer, viewport: VIEWPORT, palette })
  return recorder
}

function pathPoints(recorder: ReturnType<typeof drawn>) {
  const { segments } = recorder
  return [segments[0]!.from, ...segments.map((segment) => segment.to)]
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

  it.each(['belowRooms', 'belowWalls', 'atWalls', 'aboveWalls', 'annotation'] as const)(
    'strokes a polygon of the %s layer at the weight of that layer',
    (layer) => {
      const recorder = drawn([polygon(TRIANGLE, layer, { stroke: 'outline' })], layer)

      expect(recorder.strokes.map((entry) => entry.width)).toEqual([
        PLAN_INK_WIDTH[PLAN_LAYER_INK_ROLE[layer]],
      ])
    },
  )

  it('strokes a polygon below the rooms at the annotation weight', () => {
    const recorder = drawn([polygon(TRIANGLE, 'belowRooms', { stroke: 'outline' })], 'belowRooms')

    expect(recorder.strokes.map((entry) => entry.width)).toEqual([PLAN_INK_WIDTH.annotation])
  })

  it('strokes a wall-layer polygon at the cut weight', () => {
    const recorder = drawn([polygon(TRIANGLE, 'atWalls', { stroke: 'outline' })], 'atWalls')

    expect(recorder.strokes.map((entry) => entry.width)).toEqual([PLAN_INK_WIDTH.cut])
  })

  it('fills a surface fill polygon with the surface fill color and strokes it with the outline ink', () => {
    const recorder = drawn(
      [polygon(TRIANGLE, 'atWalls', { fill: 'surfaceFill', stroke: 'outline' })],
      'atWalls',
    )

    expect(recorder.fills).toEqual([PALETTE.surfaceFill])
    expect(recorder.strokes).toEqual([
      { style: PALETTE.wall, width: PLAN_INK_WIDTH[PLAN_LAYER_INK_ROLE.atWalls] },
    ])
    expect(recorder.ops.indexOf('fill')).toBeLessThan(recorder.ops.indexOf('stroke'))
  })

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

  it('neither fills nor strokes a polygon that has neither', () => {
    const recorder = drawn([polygon(TRIANGLE, 'atWalls', {})], 'atWalls')

    expect(recorder.fills).toEqual([])
    expect(recorder.strokes).toEqual([])
  })

  it('neither fills nor strokes a polyline that has no stroke', () => {
    const recorder = drawn([polyline(TRIANGLE, 'atWalls', {})], 'atWalls')

    expect(recorder.fills).toEqual([])
    expect(recorder.strokes).toEqual([])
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
    expect(first.strokes.map((s) => s.style)).toEqual([PALETTE.wall])
    expect(second.fills).toEqual([other.poche])
    expect(second.strokes.map((s) => s.style)).toEqual([other.wall])
  })

  it('draws two polygons in the order given', () => {
    const recorder = drawn(
      [
        polygon(OTHER_TRIANGLE, 'atWalls', { stroke: 'outline' }),
        polygon(TRIANGLE, 'atWalls', { stroke: 'outline' }),
      ],
      'atWalls',
    )

    expect(recorder.segments.map((segment) => segment.to)).toEqual([
      ...screenPoints(OTHER_TRIANGLE.slice(1)),
      ...screenPoints(TRIANGLE.slice(1)),
    ])
  })
})

describe('drawPlanPrimitives of a tinted polygon', () => {
  it('fills with the tint in place of the ink and keeps the stroke ink', () => {
    const inked = polygon(TRIANGLE, 'atWalls', { fill: 'surfaceFill', stroke: 'outline' })
    const tinted = { ...inked, primitive: { ...inked.primitive, tint: '#9aa583' } }

    const recorder = drawn([tinted, inked], 'atWalls')

    expect(recorder.fills).toEqual(['#9aa583', PALETTE.surfaceFill])
    expect(recorder.strokes.map((entry) => entry.style)).toEqual([PALETTE.wall, PALETTE.wall])
  })
})

const HIDDEN_DASH = [6, 4]

function polyline(
  points: readonly Point[],
  layer: PlanLayer,
  style: PlanStyle,
): PlacedPlanPrimitive {
  return { nodeId: 'node:a', primitive: { shape: 'polyline', points, layer, style } }
}

describe('drawPlanPrimitives of a polyline', () => {
  it('strokes one open path through its points and never fills it', () => {
    const recorder = drawn(
      [polyline(TRIANGLE, 'aboveWalls', { fill: 'cutFill', stroke: 'outline' })],
      'aboveWalls',
    )

    expect(pathPoints(recorder)).toEqual(screenPoints(TRIANGLE))
    expect(recorder.segments).toHaveLength(2)
    expect(recorder.ops.filter((op) => op === 'beginPath')).toHaveLength(1)
    expect(recorder.ops).not.toContain('closePath')
    expect(recorder.fills).toEqual([])
    expect(recorder.strokes).toEqual([
      { style: PALETTE.wall, width: PLAN_INK_WIDTH[PLAN_LAYER_INK_ROLE.aboveWalls] },
    ])
  })

  it('makes no line dash call for a polyline with no dash', () => {
    const recorder = drawn([polyline(TRIANGLE, 'aboveWalls', { stroke: 'outline' })], 'aboveWalls')

    expect(recorder.lineDashes).toEqual([])
    expect(recorder.strokeDashes).toEqual([[]])
  })

  it('strokes a hidden polyline between setting the dash and clearing it', () => {
    const recorder = drawn(
      [polyline(TRIANGLE, 'aboveWalls', { stroke: 'hiddenLine', dash: 'hidden' })],
      'aboveWalls',
    )

    expect(recorder.lineDashes).toEqual([HIDDEN_DASH, []])
    expect(recorder.strokeDashes).toEqual([HIDDEN_DASH])
    expect(recorder.ops.indexOf('setLineDash')).toBeLessThan(recorder.ops.indexOf('stroke'))
    expect(recorder.ops.lastIndexOf('setLineDash')).toBeGreaterThan(recorder.ops.indexOf('stroke'))
  })

  it('draws a solid polyline after a dashed one with no dash', () => {
    const recorder = drawn(
      [
        polyline(TRIANGLE, 'aboveWalls', { stroke: 'hiddenLine', dash: 'hidden' }),
        polyline(OTHER_TRIANGLE, 'aboveWalls', { stroke: 'outline' }),
      ],
      'aboveWalls',
    )

    expect(recorder.strokeDashes).toEqual([HIDDEN_DASH, []])
  })
})

describe('drawPlanPrimitives of a hidden polygon', () => {
  it('dashes the outline and leaves the fill as it was', () => {
    const recorder = drawn(
      [polygon(TRIANGLE, 'atWalls', { fill: 'cutFill', stroke: 'outline', dash: 'hidden' })],
      'atWalls',
    )

    expect(recorder.fills).toEqual([PALETTE.poche])
    expect(recorder.lineDashes).toEqual([HIDDEN_DASH, []])
    expect(recorder.strokeDashes).toEqual([HIDDEN_DASH])
  })

  it('draws a solid polygon after a dashed one with no dash', () => {
    const recorder = drawn(
      [
        polygon(TRIANGLE, 'atWalls', { stroke: 'outline', dash: 'hidden' }),
        polygon(OTHER_TRIANGLE, 'atWalls', { stroke: 'outline' }),
      ],
      'atWalls',
    )

    expect(recorder.strokeDashes).toEqual([HIDDEN_DASH, []])
  })
})
