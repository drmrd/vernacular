import { describe, expect, it, vi } from 'vitest'
import { BUILTIN_ELEMENT_KINDS } from '../elements/builtin-kinds'
import { createElementKindRegistry, type ElementKind } from '../elements/element-kind'
import { testElementKind } from '../elements/element-kind-test-support'
import type { ElementSceneNode } from '../elements/element-scene-node'
import type { PlanPrimitive } from '../elements/plan-primitive'
import { createChimney, createEmptyProject, createFloor } from '../model/factories'
import type { Project } from '../model/types'
import { HIP_KINDS, sampleRoof } from '../roof/roof-samples-test-support'
import { chimneyKind } from './chimney-kind'
import { porchKind } from './porch-kind'
import { roofKind } from './roof-kind'
import { elementPlanPrimitives } from './element-plan-primitives'
import { roofPlanPrimitives } from './roof-plan-primitives'
import type { RoofSceneNode } from './roof-scene-node'
import { deriveSceneGraph } from './scene-graph'

const LOWER = 'floor-lower'
const UPPER = 'floor-upper'
const UPPER_ELEVATION = 3000

function nodeOf(kind: string, id: string, floorId: string): ElementSceneNode {
  return { id: `${kind}:${id}`, kind, element: { kind, id }, floorId }
}

function triangleAt(layer: PlanPrimitive['layer'], x: number): PlanPrimitive {
  const points = [
    { x, y: 0 },
    { x: x + 100, y: 0 },
    { x: x + 100, y: 100 },
  ]
  return { shape: 'polygon', points, layer, style: { stroke: 'outline' } }
}

/** A kind whose primitives name the node and the floor asked for. */
function testKind(id: string): ElementKind {
  return testElementKind({
    id,
    planPrimitives: (node, context) => [
      triangleAt('atWalls', node.element.id.length),
      triangleAt(context.floorId === node.floorId ? 'aboveWalls' : 'belowWalls', 0),
    ],
  })
}

function houseWithRoofAndStack(): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  return {
    ...project,
    floors: [
      createFloor('Lower', { id: LOWER, elevation: 0 }),
      {
        ...createFloor('Upper', { id: UPPER, elevation: UPPER_ELEVATION }),
        roofs: [sampleRoof(HIP_KINDS)],
      },
    ],
    chimneys: [createChimney({ id: 'stack', position: { x: 1000, y: 1000 }, baseFloorId: LOWER })],
  }
}

describe('elementPlanPrimitives with the built-in registry', () => {
  it('lists what the stack, the roof, and the porch kinds list, with no primitives from the older kinds', () => {
    const project = houseWithRoofAndStack()
    const context = { floorId: LOWER }
    const threeKinds = createElementKindRegistry([chimneyKind, roofKind, porchKind])

    const placed = elementPlanPrimitives(deriveSceneGraph(project), BUILTIN_ELEMENT_KINDS, context)

    expect(placed).toEqual(
      elementPlanPrimitives(deriveSceneGraph(project, threeKinds), threeKinds, context),
    )
    expect(placed.length).toBeGreaterThan(0)
  })
})

describe('elementPlanPrimitives', () => {
  it('lists each kind in registry order, then node order, then the order the kind returned, each with its node id', () => {
    const alpha = testKind('alpha')
    const beta = testKind('beta')
    const a1 = nodeOf('alpha', 'a1', LOWER)
    const a22 = nodeOf('alpha', 'a22', LOWER)
    const b1 = nodeOf('beta', 'b1', LOWER)
    const context = { floorId: LOWER }

    const placed = elementPlanPrimitives(
      { elements: { alpha: [a1, a22], beta: [b1] } },
      createElementKindRegistry([beta, alpha]),
      context,
    )

    expect(placed).toEqual([
      ...beta.planPrimitives(b1, context).map((primitive) => ({ nodeId: b1.id, primitive })),
      ...alpha.planPrimitives(a1, context).map((primitive) => ({ nodeId: a1.id, primitive })),
      ...alpha.planPrimitives(a22, context).map((primitive) => ({ nodeId: a22.id, primitive })),
    ])
  })

  it('asks each kind once for every node on every floor, with the context it was given', () => {
    const planPrimitives = vi.fn<ElementKind['planPrimitives']>(() => [])
    const kind: ElementKind = { ...testKind('alpha'), planPrimitives }
    const onLower = nodeOf('alpha', 'a1', LOWER)
    const onUpper = nodeOf('alpha', 'a2', UPPER)
    const context = { floorId: LOWER }

    elementPlanPrimitives(
      { elements: { alpha: [onLower, onUpper] } },
      createElementKindRegistry([kind]),
      context,
    )

    expect(planPrimitives.mock.calls).toEqual([
      [onLower, context],
      [onUpper, context],
    ])
  })

  it('includes the primitives a kind gives for a floor other than the floor of its node', () => {
    const onUpper = nodeOf('alpha', 'a1', UPPER)

    const placed = elementPlanPrimitives(
      { elements: { alpha: [onUpper] } },
      createElementKindRegistry([testKind('alpha')]),
      { floorId: LOWER },
    )

    expect(placed.map((entry) => entry.primitive.layer)).toEqual(['atWalls', 'belowWalls'])
  })

  it('gives nothing, and throws nothing, for a kind in the graph that is not registered', () => {
    const registry = createElementKindRegistry([testKind('alpha')])

    expect(
      elementPlanPrimitives(
        { elements: { stranger: [nodeOf('stranger', 's1', LOWER)] } },
        registry,
        { floorId: LOWER },
      ),
    ).toEqual([])
  })

  it('gives nothing, and throws nothing, for a registered kind that has no nodes', () => {
    const registry = createElementKindRegistry([testKind('alpha'), testKind('beta')])

    const b1 = nodeOf('beta', 'b1', LOWER)
    const context = { floorId: LOWER }

    expect(elementPlanPrimitives({ elements: { beta: [b1] } }, registry, context)).toEqual(
      testKind('beta')
        .planPrimitives(b1, context)
        .map((primitive) => ({ nodeId: b1.id, primitive })),
    )
  })

  it('gives an empty list for a graph with no element nodes', () => {
    expect(
      elementPlanPrimitives({ elements: {} }, BUILTIN_ELEMENT_KINDS, { floorId: LOWER }),
    ).toEqual([])
  })
})

describe('elementPlanPrimitives of a house with a roof and a stack', () => {
  const graph = deriveSceneGraph(houseWithRoofAndStack())

  function shapesOn(floorId: string): PlanPrimitive['shape'][] {
    return elementPlanPrimitives(graph, BUILTIN_ELEMENT_KINDS, { floorId }).map(
      (entry) => entry.primitive.shape,
    )
  }

  it('gives the upper floor its stack polygon and the polylines of its roof', () => {
    const shapes = shapesOn(UPPER)
    const [roofNode] = graph.elements['roof'] as RoofSceneNode[]
    if (roofNode === undefined) throw new Error('expected the house to have a roof node')
    const roofPolylineCount = roofPlanPrimitives(roofNode, { floorId: UPPER }).length

    expect(shapes.filter((shape) => shape === 'polygon')).toHaveLength(1)
    expect(shapes.filter((shape) => shape === 'polyline')).toHaveLength(roofPolylineCount)
  })

  it('gives the ground floor its stack polygon and no polyline', () => {
    expect(shapesOn(LOWER)).toEqual(['polygon'])
  })
})
