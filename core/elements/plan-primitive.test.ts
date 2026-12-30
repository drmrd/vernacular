import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { BUILTIN_ELEMENT_KINDS } from './builtin-kinds'
import {
  PLAN_INKS,
  PLAN_LAYERS,
  planPrimitivesInLayer,
  planPrimitivesWithoutRoofLines,
  type PlacedPlanPrimitive,
  type PlanPrimitive,
} from './plan-primitive'

const triangle: readonly Point[] = [
  { x: 0, y: 0 },
  { x: 1000, y: 0 },
  { x: 0, y: 1000 },
]

function placed(nodeId: string, layer: PlanPrimitive['layer']): PlacedPlanPrimitive {
  return { nodeId, primitive: { shape: 'polygon', points: triangle, layer, style: {} } }
}

function markedToHide(nodeId: string, layer: PlanPrimitive['layer']): PlacedPlanPrimitive {
  const { primitive } = placed(nodeId, layer)
  return { nodeId, primitive: { ...primitive, hidesWithRoofLines: true } }
}

describe('PLAN_LAYERS', () => {
  it('lists the five layers in drawing order, lowest first', () => {
    expect(PLAN_LAYERS).toEqual(['belowRooms', 'belowWalls', 'atWalls', 'aboveWalls', 'annotation'])
  })
})

describe('PLAN_INKS', () => {
  it('lists the five inks a primitive can name', () => {
    expect(PLAN_INKS).toEqual([
      'outline',
      'cutFill',
      'hiddenLine',
      'lightHiddenLine',
      'surfaceFill',
    ])
  })
})

describe('the plan vocabulary and the built-in element kinds', () => {
  it('shares no name between a layer or an ink and the id of a kind', () => {
    const kindIds = BUILTIN_ELEMENT_KINDS.kinds.map((kind) => kind.id)
    const vocabulary: readonly string[] = [...PLAN_LAYERS, ...PLAN_INKS]

    expect(vocabulary.filter((name) => kindIds.includes(name))).toEqual([])
  })
})

describe('PlanPrimitive', () => {
  it('describes a polygon and a polyline, each with a layer and a style', () => {
    const polygon = {
      shape: 'polygon',
      points: triangle,
      layer: 'atWalls',
      style: { fill: 'cutFill', stroke: 'outline' },
    } satisfies PlanPrimitive
    const polyline = {
      shape: 'polyline',
      points: triangle.slice(0, 2),
      layer: 'aboveWalls',
      style: { stroke: 'lightHiddenLine', dash: 'hidden' },
    } satisfies PlanPrimitive

    expect([polygon.shape, polyline.shape]).toEqual(['polygon', 'polyline'])
  })
})

describe('planPrimitivesInLayer', () => {
  it('keeps the primitives of the layer in their given order', () => {
    const all = [
      placed('first', 'aboveWalls'),
      placed('other', 'atWalls'),
      placed('second', 'aboveWalls'),
      placed('third', 'aboveWalls'),
    ]

    const result = planPrimitivesInLayer(all, 'aboveWalls')

    expect(result.map((entry) => entry.nodeId)).toEqual(['first', 'second', 'third'])
  })

  it('returns an empty list for a layer with no primitives', () => {
    const all = [placed('only', 'atWalls')]

    expect(planPrimitivesInLayer(all, 'annotation')).toEqual([])
  })
})

describe('planPrimitivesWithoutRoofLines', () => {
  it('drops the marked primitives of every layer and keeps the unmarked ones in their order', () => {
    const all = PLAN_LAYERS.flatMap((layer) => [
      markedToHide(`marked:${layer}`, layer),
      placed(`unmarked:${layer}`, layer),
    ])

    const result = planPrimitivesWithoutRoofLines(all)

    expect(result.map((entry) => entry.nodeId)).toEqual(
      PLAN_LAYERS.map((layer) => `unmarked:${layer}`),
    )
  })
})
