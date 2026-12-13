import { describe, it, expect, vi } from 'vitest'
import {
  BUILTIN_ELEMENT_KINDS,
  createElementKindRegistry,
  linePath,
  type DimensionSceneNode,
  type ElementKind,
  type ElementRef,
  type ElementSceneNode,
  type FurnitureSceneNode,
  type OpeningSceneNode,
  type PlanBounds,
  type Point,
  type RoomSceneNode,
  type StairSceneNode,
  type WallSceneNode,
} from '../../core'
import { testElementKind } from '../../core/elements/element-kind-test-support'
import { around, sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'
import { planHitTest, type PlanSelectables } from './plan-hit-test'

const TOLERANCE_MM = 50
const CLICK: Point = { x: 1500, y: 10 }
const WALL_THICKNESS_MM = 114

interface TestNode extends ElementSceneNode {
  /** What the test kind answers for `hitTest`; `null` is a miss. */
  distance: number | null
  box: PlanBounds
}

const CLICK_BOX = around(CLICK, 100)

function testNode(id: string, kind: string, parts: Partial<TestNode> = {}): TestNode {
  return {
    id,
    kind,
    element: { kind, id },
    floorId: 'g',
    distance: 0,
    box: CLICK_BOX,
    ...parts,
  }
}

function kindWithPriority(
  id: string,
  hitPriority: number,
  hitTest: ElementKind<TestNode>['hitTest'] = (node) => node.distance,
): ElementKind {
  return testElementKind<TestNode>({
    id,
    hitPriority,
    bounds: (node) => node.box,
    hitTest,
  }) as ElementKind
}

function selectables(
  kinds: readonly ElementKind[],
  nodesByKind: Record<string, readonly ElementSceneNode[]>,
  hiddenNodeIds?: ReadonlySet<string>,
): PlanSelectables {
  return {
    graph: { elements: nodesByKind },
    kinds: createElementKindRegistry(kinds),
    hiddenNodeIds: hiddenNodeIds ?? new Set<string>(),
  }
}

describe('planHitTest with test kinds', () => {
  it('gives the element of the node that is hit', () => {
    const node = testNode('a1', 'a')

    expect(
      planHitTest(selectables([kindWithPriority('a', 1)], { a: [node] }), CLICK, TOLERANCE_MM),
    ).toEqual({ kind: 'a', id: 'a1' } satisfies ElementRef)
  })

  it('gives null when no node is hit', () => {
    const node = testNode('a1', 'a', { distance: null })

    expect(
      planHitTest(selectables([kindWithPriority('a', 1)], { a: [node] }), CLICK, TOLERANCE_MM),
    ).toBeNull()
  })

  it.each([
    ['the higher priority kind registered first', ['high', 'low']],
    ['the higher priority kind registered last', ['low', 'high']],
  ])('prefers the kind of higher priority over a nearer node, with %s', (_name, order) => {
    const kinds = order.map((id) => kindWithPriority(id, id === 'high' ? 10 : 1))
    const nodes = {
      high: [testNode('far', 'high', { distance: 40 })],
      low: [testNode('near', 'low', { distance: 0 })],
    }

    expect(planHitTest(selectables(kinds, nodes), CLICK, TOLERANCE_MM)).toEqual({
      kind: 'high',
      id: 'far',
    })
  })

  it('prefers the nearer of two nodes of one kind', () => {
    const nodes = {
      a: [testNode('near', 'a', { distance: 5 }), testNode('far', 'a', { distance: 30 })],
    }

    expect(
      planHitTest(selectables([kindWithPriority('a', 1)], nodes), CLICK, TOLERANCE_MM),
    ).toEqual({ kind: 'a', id: 'near' })
  })

  it('prefers the later of two nodes of one kind at equal distance', () => {
    const nodes = {
      a: [testNode('first', 'a', { distance: 5 }), testNode('last', 'a', { distance: 5 })],
    }

    expect(
      planHitTest(selectables([kindWithPriority('a', 1)], nodes), CLICK, TOLERANCE_MM),
    ).toEqual({ kind: 'a', id: 'last' })
  })

  it('asks a kind to hit test only the nodes whose bounds grown by the tolerance hold the point', () => {
    const hitTest = vi.fn((node: TestNode) => node.distance)
    const nearBox = around({ x: CLICK.x + 100 + TOLERANCE_MM - 1, y: CLICK.y }, 100)
    const farBox = around({ x: CLICK.x + 100 + TOLERANCE_MM + 1, y: CLICK.y }, 100)
    const nodes = {
      a: [
        testNode('under', 'a'),
        testNode('within-tolerance', 'a', { box: nearBox }),
        testNode('far', 'a', { box: farBox }),
      ],
    }

    planHitTest(selectables([kindWithPriority('a', 1, hitTest)], nodes), CLICK, TOLERANCE_MM)

    expect(hitTest.mock.calls.map(([node]) => node.id).sort()).toEqual([
      'under',
      'within-tolerance',
    ])
  })

  it('misses a hidden node and hits the node under it', () => {
    const nodes = {
      top: [testNode('hidden', 'top')],
      under: [testNode('visible', 'under')],
    }
    const kinds = [kindWithPriority('top', 10), kindWithPriority('under', 1)]

    expect(
      planHitTest(selectables(kinds, nodes, new Set(['hidden'])), CLICK, TOLERANCE_MM),
    ).toEqual({ kind: 'under', id: 'visible' })
  })

  it('gives one element for two nodes of it, such as a stack on two floors', () => {
    const stack: ElementRef = { kind: 'a', id: 'stack' }
    const nodes = {
      a: [
        testNode('stack:g', 'a', { element: stack, floorId: 'g' }),
        testNode('stack:u', 'a', { element: stack, floorId: 'u' }),
      ],
    }

    expect(
      planHitTest(selectables([kindWithPriority('a', 1)], nodes), CLICK, TOLERANCE_MM),
    ).toEqual(stack)
  })
})

describe('planHitTest with the built-in element kinds', () => {
  const nodeOf = {
    wall: (): WallSceneNode =>
      sceneNode({
        id: 'wall:w',
        kind: 'wall',
        floorId: 'g',
        path: linePath({ x: 0, y: 0 }, { x: 4000, y: 0 }),
        thickness: WALL_THICKNESS_MM,
      }),
    opening: (): OpeningSceneNode =>
      sceneNode<OpeningSceneNode>({
        id: 'opening:o',
        kind: 'opening',
        floorId: 'g',
        type: 'single-swing-door',
        center: { x: 1500, y: 0 },
        along: { x: 1, y: 0 },
        normal: { x: 0, y: 1 },
        width: 800,
        height: 2032,
        sillHeight: 0,
        hostThickness: WALL_THICKNESS_MM,
        orientation: { hinge: 'start', facing: 'positive' },
      }),
    dimension: (): DimensionSceneNode =>
      sceneNode({
        id: 'dimension:d',
        kind: 'dimension',
        floorId: 'g',
        start: { x: 0, y: 0 },
        end: { x: 4000, y: 0 },
        offset: 0,
        length: 4000,
      }),
    stair: (): StairSceneNode =>
      sceneNode<StairSceneNode>({
        id: 'stair:s',
        kind: 'stair',
        floorId: 'g',
        wellFloorId: 'upper',
        runType: 'straight',
        position: { x: 1000, y: 0 },
        width: 1000,
        length: 3000,
        rotation: 0,
      }),
    room: (): RoomSceneNode => {
      const polygon = [
        { x: 0, y: 0 },
        { x: 4000, y: 0 },
        { x: 4000, y: 4000 },
        { x: 0, y: 4000 },
      ]
      return sceneNode({
        id: 'room:r',
        kind: 'room',
        floorId: 'g',
        polygon,
        area: 0,
        clearPolygon: polygon,
      })
    },
    furniture: (): FurnitureSceneNode =>
      sceneNode<FurnitureSceneNode>({
        id: 'furniture:f',
        kind: 'furniture',
        floorId: 'g',
        footprintCorners: [
          { x: 1200, y: -300 },
          { x: 1800, y: -300 },
          { x: 1800, y: 300 },
          { x: 1200, y: 300 },
        ],
        elevationZ: 0,
        height: 700,
        assetRef: { scope: 'user', contentHash: 'h' },
      }),
  }

  type KindName = keyof typeof nodeOf

  function hitAmong(names: readonly KindName[]): ElementRef | null {
    const graph = sceneGraph({
      walls: names.includes('wall') ? [nodeOf.wall()] : [],
      openings: names.includes('opening') ? [nodeOf.opening()] : [],
      dimensions: names.includes('dimension') ? [nodeOf.dimension()] : [],
      stairs: names.includes('stair') ? [nodeOf.stair()] : [],
      rooms: names.includes('room') ? [nodeOf.room()] : [],
      furniture: names.includes('furniture') ? [nodeOf.furniture()] : [],
    })
    return planHitTest(
      { graph, kinds: BUILTIN_ELEMENT_KINDS, hiddenNodeIds: new Set() },
      CLICK,
      TOLERANCE_MM,
    )
  }

  it.each(Object.keys(nodeOf) as KindName[])('hits a lone %s at the click', (name) => {
    expect(hitAmong([name])).toEqual(nodeOf[name]().element)
  })

  it.each<[KindName, KindName]>([
    ['opening', 'wall'],
    ['wall', 'dimension'],
    ['dimension', 'stair'],
    ['stair', 'room'],
  ])('prefers a %s over a %s under the same point', (winner, loser) => {
    expect(hitAmong([loser, winner])).toEqual(nodeOf[winner]().element)
  })

  it('prefers a furniture piece over every other kind under the same point', () => {
    const everyKind: KindName[] = ['wall', 'opening', 'dimension', 'stair', 'room', 'furniture']

    expect(hitAmong(everyKind)).toEqual({ kind: 'furniture', id: 'f' })
  })
})
