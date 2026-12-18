import { describe, expect, it } from 'vitest'
import {
  BUILTIN_ELEMENT_KINDS,
  DEFAULT_METRIC_PREFERENCES,
  createElementKindRegistry,
  elementKey,
  elementLabels,
  planBoundsOf,
  type ElementSceneNode,
  type Point,
  type SceneGraph,
} from '../../core'
import { testElementKind } from '../../core/elements/element-kind-test-support'
import {
  footprintOf,
  largeRoof,
  sceneOfRoofs,
  smallRoof,
} from '../../core/scene/covered-roof-test-support'
import { sceneGraph } from '../../core/scene/scene-node-test-support'
import { BUILTIN_ELEMENT_EDITORS } from '../elements/builtin-editors'
import { createElementEditorRegistry, type ElementEditorRegistry } from '../elements/element-editor'
import { testElementEditor } from '../elements/element-editor-test-support'
import { hiddenPlanNodeIds } from './hidden-plan-nodes'
import { overlayEntities, type OverlayEntity, type OverlaySource } from './overlay-entities'
import {
  PLAN_FLOOR_ID,
  dimensionNode,
  graphOfEveryKind,
  hipRoofNode,
  roomNode,
  stackNode,
  tracedUnderlayNode,
  wallNode,
  windowNode,
} from './overlay-element-fixtures-test-support'

function sourceOf(graph: SceneGraph, overrides: Partial<OverlaySource> = {}): OverlaySource {
  return {
    graph,
    kinds: BUILTIN_ELEMENT_KINDS,
    editors: BUILTIN_ELEMENT_EDITORS,
    hiddenNodeIds: new Set<string>(),
    labels: elementLabels(graph, BUILTIN_ELEMENT_KINDS),
    selectedKeys: new Set<string>(),
    preferences: DEFAULT_METRIC_PREFERENCES,
    ...overrides,
  }
}

function entityOf(entities: readonly OverlayEntity[], key: string): OverlayEntity {
  const found = entities.find((entity) => entity.id === key)
  if (found === undefined) {
    throw new Error(`no proxy for ${key}`)
  }
  return found
}

function centerOf(bounds: { min: Point; max: Point }): Point {
  return { x: (bounds.min.x + bounds.max.x) / 2, y: (bounds.min.y + bounds.max.y) / 2 }
}

function planBoundsOrThrow(points: readonly Point[]): { min: Point; max: Point } {
  const bounds = planBoundsOf(points)
  if (bounds === null) {
    throw new Error('no points')
  }
  return bounds
}

function plainNode(kind: string, id: string): ElementSceneNode {
  return { id: `${kind}:${id}`, kind, element: { kind, id }, floorId: PLAN_FLOOR_ID }
}

describe('overlayEntities order and identity', () => {
  it('lists the proxies in registry order, then node order, with the element key as the id', () => {
    const kinds = createElementKindRegistry([
      testElementKind({ id: 'beta' }),
      testElementKind({ id: 'alpha' }),
    ])
    const graph = sceneGraph({
      elements: {
        alpha: [plainNode('alpha', 'a1')],
        beta: [plainNode('beta', 'b1'), plainNode('beta', 'b2')],
      },
    })
    const labels = new Map([
      ['alpha:a1', 'Alpha 1'],
      ['beta:b1', 'Beta 1'],
      ['beta:b2', 'Beta 2'],
    ])

    const result = overlayEntities(sourceOf(graph, { kinds, labels }))

    expect(result.map((entity) => entity.id)).toEqual(['beta:b1', 'beta:b2', 'alpha:a1'])
    expect(result.map((entity) => entity.element)).toEqual([
      { kind: 'beta', id: 'b1' },
      { kind: 'beta', id: 'b2' },
      { kind: 'alpha', id: 'a1' },
    ])
    expect(result.map((entity) => entity.kind)).toEqual(['beta', 'beta', 'alpha'])
  })

  it('puts walls, rooms, openings, and dimensions first, then every other element once', () => {
    const graph = graphOfEveryKind()

    const result = overlayEntities(sourceOf(graph))

    expect(result.slice(0, 4).map((entity) => entity.kind)).toEqual([
      'wall',
      'room',
      'opening',
      'dimension',
    ])
    const expectedKeys = BUILTIN_ELEMENT_KINDS.kinds.flatMap((kind) =>
      (graph.elements[kind.id] ?? []).map((node) => elementKey(node.element)),
    )
    expect(result.map((entity) => entity.id)).toEqual(expectedKeys)
    expect(result).toHaveLength(10)
  })

  it('returns no proxies for a graph with no elements', () => {
    expect(overlayEntities(sourceOf(sceneGraph()))).toEqual([])
  })

  it('marks only the proxies whose keys are selected', () => {
    const roofKey = elementKey(hipRoofNode().element)
    const selectedKeys = new Set(['opening:o1', roofKey])

    const result = overlayEntities(sourceOf(graphOfEveryKind(), { selectedKeys }))

    expect(result.filter((entity) => entity.selected).map((entity) => entity.id)).toEqual([
      'opening:o1',
      roofKey,
    ])
  })
})

describe('overlayEntities labels', () => {
  it('reads the label, then the measure, of a wall, a window, and a dimension', () => {
    const result = overlayEntities(sourceOf(graphOfEveryKind()))

    expect(entityOf(result, 'wall:w1').label).toBe('Wall 1, 3.00 m')
    expect(entityOf(result, 'opening:o1').label).toBe('Double Hung Window 1, 90.0 cm wide')
    expect(entityOf(result, 'dimension:d1').label).toBe('Dimension 1, 2.50 m')
  })

  it('reads a named room by its name and its area', () => {
    const result = overlayEntities(sourceOf(graphOfEveryKind()))

    expect(entityOf(result, 'room:r1').label).toBe('Room Kitchen, 12 m²')
  })

  it('reads an unnamed room by its number, with the clause for an interior void', () => {
    const hole: Point[] = [
      { x: 1000, y: 1000 },
      { x: 2000, y: 1000 },
      { x: 2000, y: 2000 },
    ]
    const graph = sceneGraph({ rooms: [roomNode(undefined, [hole])] })

    const result = overlayEntities(sourceOf(graph))

    expect(entityOf(result, 'room:r1').label).toBe('Room 1, 12 m², with an interior void')
  })

  it('reads a stack, a roof, a porch, a stair, a piece, and an underlay by their labels alone', () => {
    const result = overlayEntities(sourceOf(graphOfEveryKind()))

    expect(result.slice(4).map((entity) => entity.label)).toEqual([
      'Straight Stair 1',
      'Reading Nook Chair',
      'Underlay 1',
      'Chimney 1',
      'Roof 1',
      'Front porch',
    ])
  })

  it('keeps the number of a stack when only the floor it is drawn on is in the graph', () => {
    const wholeBuilding = sceneGraph({
      elements: { chimney: [stackNode('stack-a', 'f1'), stackNode('stack-b', 'f2')] },
    })
    const upperFloor = sceneGraph({ elements: { chimney: [stackNode('stack-b', 'f2')] } })

    const result = overlayEntities(
      sourceOf(upperFloor, { labels: elementLabels(wholeBuilding, BUILTIN_ELEMENT_KINDS) }),
    )

    expect(result.map((entity) => entity.label)).toEqual(['Chimney 2'])
  })

  it('gives a stack with nodes on two floors one proxy with one label', () => {
    const graph = sceneGraph({
      elements: { chimney: [stackNode('stack', 'f1'), stackNode('stack', 'f2')] },
    })

    const result = overlayEntities(sourceOf(graph))

    expect(result.map((entity) => [entity.id, entity.label])).toEqual([
      ['chimney:stack', 'Chimney 1'],
    ])
  })
})

describe('overlayEntities for a roof that another roof covers', () => {
  it('puts the proxy of the covered roof at the center of its footprint', () => {
    const covered = smallRoof()
    const graph = sceneOfRoofs([largeRoof(), covered])

    const result = overlayEntities(sourceOf(graph))

    const proxy = entityOf(result, `roof:${covered.id}`)
    expect(proxy.label).toBe('Roof 2')
    expect(proxy.anchor).toEqual(centerOf(planBoundsOrThrow(footprintOf(covered))))
  })
})

describe('overlayEntities measure clause', () => {
  const alphaGraph = sceneGraph({ elements: { alpha: [plainNode('alpha', 'a1')] } })
  const alphaKinds = createElementKindRegistry([testElementKind({ id: 'alpha' })])
  const alphaLabels = new Map([['alpha:a1', 'Alpha 1']])

  function labelWith(editors: ElementEditorRegistry): string | undefined {
    const source = sourceOf(alphaGraph, { kinds: alphaKinds, labels: alphaLabels, editors })
    return overlayEntities(source)[0]?.label
  }

  it('reads the measure the entry of a kind gives after the label', () => {
    const editors = createElementEditorRegistry([
      testElementEditor({ kind: 'alpha', measure: () => ', 7 widgets' }),
    ])

    expect(labelWith(editors)).toBe('Alpha 1, 7 widgets')
  })

  it('hands the node and the unit preferences to the measure of the entry', () => {
    const editors = createElementEditorRegistry([
      testElementEditor({
        kind: 'alpha',
        measure: (node, preferences) => `, ${node.id} in ${preferences.system}`,
      }),
    ])

    expect(labelWith(editors)).toBe('Alpha 1, alpha:a1 in metric')
  })

  it('reads the label alone for a kind whose entry gives no measure', () => {
    const editors = createElementEditorRegistry([testElementEditor({ kind: 'alpha' })])

    expect(labelWith(editors)).toBe('Alpha 1')
  })

  it('reads the label alone for a kind with no entry', () => {
    expect(labelWith(createElementEditorRegistry([]))).toBe('Alpha 1')
  })
})

describe('overlayEntities anchors', () => {
  function entryAnchor(kindId: string, node: ElementSceneNode): Point | undefined {
    return BUILTIN_ELEMENT_EDITORS.editor(kindId)?.anchor?.(node)
  }

  it('keeps the anchors of a wall, a room, an opening, and a dimension', () => {
    const result = overlayEntities(sourceOf(graphOfEveryKind()))

    expect(entityOf(result, 'wall:w1').anchor).toEqual(entryAnchor('wall', wallNode()))
    expect(entityOf(result, 'room:r1').anchor).toEqual(entryAnchor('room', roomNode()))
    expect(entityOf(result, 'opening:o1').anchor).toEqual(entryAnchor('opening', windowNode()))
    expect(entityOf(result, 'dimension:d1').anchor).toEqual(
      entryAnchor('dimension', dimensionNode()),
    )
  })

  describe('of a kind that is not built in', () => {
    const alphaGraph = sceneGraph({ elements: { alpha: [plainNode('alpha', 'a1')] } })
    const alphaKinds = createElementKindRegistry([
      testElementKind({
        id: 'alpha',
        bounds: () => ({ min: { x: 0, y: 0 }, max: { x: 200, y: 100 } }),
      }),
    ])

    function anchorWith(editors: ElementEditorRegistry): Point | undefined {
      const source = sourceOf(alphaGraph, { kinds: alphaKinds, editors })
      return overlayEntities(source)[0]?.anchor
    }

    it('anchors a proxy where the entry of its kind says', () => {
      const editors = createElementEditorRegistry([
        testElementEditor({ kind: 'alpha', anchor: (node) => ({ x: node.id.length, y: 7 }) }),
      ])

      expect(anchorWith(editors)).toEqual({ x: 'alpha:a1'.length, y: 7 })
    })

    it('anchors a proxy whose entry gives no anchor at the center of its bounds', () => {
      const editors = createElementEditorRegistry([testElementEditor({ kind: 'alpha' })])

      expect(anchorWith(editors)).toEqual({ x: 100, y: 50 })
    })

    it('anchors a proxy of a kind with no entry at the center of its bounds', () => {
      expect(anchorWith(createElementEditorRegistry([]))).toEqual({ x: 100, y: 50 })
    })
  })

  it('anchors every other element at the center of its bounds', () => {
    const graph = graphOfEveryKind()

    const others = overlayEntities(sourceOf(graph)).slice(4)

    expect(others).toHaveLength(6)
    for (const entity of others) {
      const kind = BUILTIN_ELEMENT_KINDS.kind(entity.kind)
      const node = (graph.elements[entity.kind] ?? [])[0]
      expect(entity.anchor).toEqual(centerOf(kind!.bounds(node!)))
    }
  })

  it('anchors a stack at the center of its footprint', () => {
    const graph = sceneGraph({ elements: { chimney: [stackNode('stack', PLAN_FLOOR_ID)] } })

    const result = overlayEntities(sourceOf(graph))

    expect(result[0]?.anchor).toEqual({ x: 1000, y: 1000 })
  })
})

describe('overlayEntities hidden nodes', () => {
  it('gives no proxy to a node that is not drawn', () => {
    const roof = hipRoofNode()
    const graph = sceneGraph({ walls: [wallNode()], elements: { roof: [roof] } })

    const result = overlayEntities(sourceOf(graph, { hiddenNodeIds: new Set([roof.id]) }))

    expect(result.map((entity) => entity.id)).toEqual(['wall:w1'])
  })
})

describe('overlayEntities with an underlay the user switched off', () => {
  it('gives a not-visible underlay no proxy when the plan hides its node', () => {
    const graph = sceneGraph({ underlays: [{ ...tracedUnderlayNode(), visible: false }] })
    const hiddenNodeIds = hiddenPlanNodeIds({
      graph,
      primitives: [],
      overlay: { showGrid: true, showDimensions: true, showRoofLines: true },
    })

    const result = overlayEntities(sourceOf(graph, { hiddenNodeIds }))

    expect(result.map((entity) => entity.label)).toEqual([])
  })
})
