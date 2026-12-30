// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import {
  PLAN_INKS,
  type PlacedPlanPrimitive,
  type PlanLayer,
  type PlanPrimitive,
  type PlanStyle,
} from '../../elements/plan-primitive'
import type { Point } from '../../model/types'
import {
  SVG_HIDDEN_LINE_DASH_MM,
  SVG_PLAN_INK_COLOR,
  SVG_PLAN_LAYER_STROKE_WIDTH_MM,
} from './svg-plan-palette'
import { renderPlanPrimitiveLayer } from './svg-plan-primitives'
import type { SvgView } from './svg-view'

const view: SvgView = {
  width: 1000,
  height: 1000,
  project: (point) => ({ x: point.x + 10, y: 500 - point.y }),
}

const SQUARE: readonly Point[] = [
  { x: 0, y: 0 },
  { x: 100, y: 0 },
  { x: 100, y: 100 },
  { x: 0, y: 100 },
]
const SQUARE_PROJECTED = '10,500 110,500 110,400 10,400'
const THREE_POINTS: readonly Point[] = [
  { x: 0, y: 0 },
  { x: 50, y: 20 },
  { x: 100, y: 0 },
]

function polygon(style: PlanStyle, layer: PlanLayer = 'atWalls'): PlanPrimitive {
  return { shape: 'polygon', points: SQUARE, layer, style }
}

function polyline(style: PlanStyle, layer: PlanLayer = 'atWalls'): PlanPrimitive {
  return { shape: 'polyline', points: THREE_POINTS, layer, style }
}

function place(primitive: PlanPrimitive, nodeId = 'node-1'): PlacedPlanPrimitive {
  return { nodeId, primitive }
}

function drawn(placed: readonly PlacedPlanPrimitive[], layer: PlanLayer): Element[] {
  const markup = renderPlanPrimitiveLayer(placed, layer, view).join('')
  const root = new DOMParser().parseFromString(
    `<svg xmlns="http://www.w3.org/2000/svg">${markup}</svg>`,
    'image/svg+xml',
  ).documentElement
  return Array.from(root.children)
}

function soleShape(primitive: PlanPrimitive): Element {
  const [group] = drawn([place(primitive)], primitive.layer)
  const shapes = Array.from(group?.children ?? [])
  expect(shapes).toHaveLength(1)
  return shapes[0] as Element
}

describe('renderPlanPrimitiveLayer', () => {
  it('draws a filled and stroked polygon with its projected points, inks, layer width, and node id', () => {
    const shape = soleShape(polygon({ fill: 'cutFill', stroke: 'outline' }))

    expect(shape.tagName).toBe('polygon')
    expect(shape.getAttribute('points')).toBe(SQUARE_PROJECTED)
    expect(shape.getAttribute('fill')).toBe(SVG_PLAN_INK_COLOR.cutFill)
    expect(shape.getAttribute('stroke')).toBe(SVG_PLAN_INK_COLOR.outline)
    expect(shape.getAttribute('stroke-width')).toBe(String(SVG_PLAN_LAYER_STROKE_WIDTH_MM.atWalls))
    expect(shape.getAttribute('data-node-id')).toBe('node-1')
  })

  it('leaves a stroked polygon unfilled and a filled polygon unstroked', () => {
    const stroked = soleShape(polygon({ stroke: 'outline' }))
    const filled = soleShape(polygon({ fill: 'cutFill' }))

    expect(stroked.getAttribute('fill')).toBe('none')
    expect(filled.hasAttribute('stroke')).toBe(false)
    expect(filled.hasAttribute('stroke-width')).toBe(false)
  })

  it('escapes quotes, ampersands, and angle brackets in a node id so it parses back unchanged', () => {
    const nodeId = 'a"b&c<d'
    const [group] = drawn([place(polygon({ stroke: 'outline' }), nodeId)], 'atWalls')

    expect(group?.children[0]?.getAttribute('data-node-id')).toBe(nodeId)
  })

  it('draws a polyline unfilled, keeping every point, with its stroke ink and layer width', () => {
    const shape = soleShape(polyline({ stroke: 'lightHiddenLine' }, 'aboveWalls'))

    expect(shape.tagName).toBe('polyline')
    expect(shape.getAttribute('points')).toBe('10,500 60,480 110,500')
    expect(shape.getAttribute('fill')).toBe('none')
    expect(shape.getAttribute('stroke')).toBe(SVG_PLAN_INK_COLOR.lightHiddenLine)
    expect(shape.getAttribute('stroke-width')).toBe(
      String(SVG_PLAN_LAYER_STROKE_WIDTH_MM.aboveWalls),
    )
  })

  it('dashes a hidden primitive and leaves others solid', () => {
    const hidden = soleShape(polyline({ stroke: 'hiddenLine', dash: 'hidden' }))
    const solid = soleShape(polyline({ stroke: 'hiddenLine' }))

    expect(hidden.getAttribute('stroke-dasharray')).toBe(SVG_HIDDEN_LINE_DASH_MM.join(' '))
    expect(solid.hasAttribute('stroke-dasharray')).toBe(false)
  })

  it.each([
    ['belowRooms', 'elements-below-rooms'],
    ['belowWalls', 'elements-below-walls'],
    ['atWalls', 'elements-at-walls'],
    ['aboveWalls', 'elements-above-walls'],
    ['annotation', 'elements-annotation'],
  ] as const)('groups the %s layer as %s, keeping the order given', (layer, name) => {
    const placed = [
      place(polyline({ stroke: 'outline' }, layer), 'first'),
      place(polygon({ stroke: 'outline' }, layer), 'second'),
    ]

    const groups = drawn(placed, layer)

    expect(groups).toHaveLength(1)
    expect(groups[0]?.getAttribute('data-layer')).toBe(name)
    expect(
      Array.from(groups[0]?.children ?? []).map((c) => c.getAttribute('data-node-id')),
    ).toEqual(['first', 'second'])
  })

  it('leaves out primitives of another layer and returns no group for an empty layer', () => {
    const placed = [place(polygon({ stroke: 'outline' }, 'atWalls'))]

    expect(renderPlanPrimitiveLayer(placed, 'annotation', view)).toEqual([])
    expect(renderPlanPrimitiveLayer([], 'atWalls', view)).toEqual([])
  })

  it('writes the surface fill color for a polygon that carries the surface fill', () => {
    const shape = soleShape(polygon({ fill: 'surfaceFill', stroke: 'outline' }))

    expect(shape.getAttribute('fill')).toBe('#e4e8ec')
    expect(shape.getAttribute('stroke')).toBe(SVG_PLAN_INK_COLOR.outline)
  })

  it('writes no surface fill color for primitives that carry other inks', () => {
    const placed = [
      place(polygon({ fill: 'cutFill', stroke: 'outline' })),
      place(polyline({ stroke: 'lightHiddenLine' })),
    ]

    expect(renderPlanPrimitiveLayer(placed, 'atWalls', view).join('')).not.toContain('#e4e8ec')
  })

  it.each(PLAN_INKS)('writes the color of the %s ink for both its stroke and its fill', (ink) => {
    const stroking = soleShape(polygon({ stroke: ink }))
    const filling = soleShape(polygon({ fill: ink }))

    expect(stroking.getAttribute('stroke')).toBe(SVG_PLAN_INK_COLOR[ink])
    expect(filling.getAttribute('fill')).toBe(SVG_PLAN_INK_COLOR[ink])
  })
})
