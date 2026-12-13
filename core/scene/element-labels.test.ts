import { describe, expect, it } from 'vitest'
import { BUILTIN_ELEMENT_KINDS } from '../elements/builtin-kinds'
import { createElementKindRegistry } from '../elements/element-kind'
import { testElementKind } from '../elements/element-kind-test-support'
import type { ElementSceneNode } from '../elements/element-scene-node'
import type { Point, StairRunType } from '../model/types'
import { chimneyKind } from './chimney-kind'
import type { ChimneySceneNode } from './chimney-scene-node'
import { elementLabels } from './element-labels'
import type {
  FurnitureSceneNode,
  OpeningSceneNode,
  RoomSceneNode,
  StairSceneNode,
} from './scene-graph'
import { sceneGraph, sceneNode } from './scene-node-test-support'

const FIRST_FLOOR = 'f1'
const SECOND_FLOOR = 'f2'
const SQUARE: Point[] = [
  { x: 0, y: 0 },
  { x: 3000, y: 0 },
  { x: 3000, y: 3000 },
  { x: 0, y: 3000 },
]
const SQUARE_AREA_MM2 = 9_000_000

function testNode(kind: string, id: string, floorId = FIRST_FLOOR): ElementSceneNode {
  return { id: `${kind}:${id}`, kind, element: { kind, id }, floorId }
}

const echoingKind = testElementKind({
  id: 'alpha',
  label: (node, index, context) =>
    `${node.element.id} at ${index} among ${context.siblings.map((s) => s.element.id).join(',')}`,
})
const plainKind = testElementKind({ id: 'beta', label: (node) => `Beta ${node.element.id}` })

describe('elementLabels with test kinds', () => {
  const registry = createElementKindRegistry([echoingKind, plainKind])

  it('holds one entry for each element, under its element key, with the label of its kind', () => {
    const graph = {
      elements: {
        alpha: [testNode('alpha', 'a1'), testNode('alpha', 'a2')],
        beta: [testNode('beta', 'b1')],
      },
    }

    const labels = elementLabels(graph, registry)

    expect(labels).toEqual(
      new Map([
        ['alpha:a1', 'a1 at 0 among a1,a2'],
        ['alpha:a2', 'a2 at 1 among a1,a2'],
        ['beta:b1', 'Beta b1'],
      ]),
    )
  })

  it('gives each kind the index among its own elements, not among every element of the graph', () => {
    const graph = {
      elements: {
        beta: [testNode('beta', 'b1')],
        alpha: [testNode('alpha', 'a1')],
      },
    }

    const labels = elementLabels(graph, registry)

    expect(labels.get('alpha:a1')).toBe('a1 at 0 among a1')
  })

  it('gives siblings one node for an element that has nodes on two floors', () => {
    const graph = {
      elements: {
        alpha: [
          testNode('alpha', 'a1', FIRST_FLOOR),
          testNode('alpha', 'a1', SECOND_FLOOR),
          testNode('alpha', 'a2', SECOND_FLOOR),
        ],
      },
    }

    const labels = elementLabels(graph, registry)

    expect(labels).toEqual(
      new Map([
        ['alpha:a1', 'a1 at 0 among a1,a2'],
        ['alpha:a2', 'a2 at 1 among a1,a2'],
      ]),
    )
  })

  it('labels an element seen on two floors from its first node in graph order', () => {
    const floorKind = testElementKind({
      id: 'delta',
      label: (node, _index, context) =>
        `${node.floorId} among ${context.siblings.map((s) => s.floorId).join(',')}`,
    })
    const graph = {
      elements: {
        delta: [testNode('delta', 'd1', SECOND_FLOOR), testNode('delta', 'd1', FIRST_FLOOR)],
      },
    }

    const labels = elementLabels(graph, createElementKindRegistry([floorKind]))

    expect(labels.get('delta:d1')).toBe('f2 among f2')
  })

  it('passes the asset names to the label of the kind', () => {
    const namesKind = testElementKind({
      id: 'gamma',
      label: (_node, _index, context) => context.assetNames?.get('hash') ?? 'no names',
    })
    const graph = { elements: { gamma: [testNode('gamma', 'g1')] } }
    const assetNames = new Map([['hash', 'Wingback Armchair']])

    const named = elementLabels(graph, createElementKindRegistry([namesKind]), { assetNames })
    const unnamed = elementLabels(graph, createElementKindRegistry([namesKind]))

    expect(named.get('gamma:g1')).toBe('Wingback Armchair')
    expect(unnamed.get('gamma:g1')).toBe('no names')
  })

  it('gives no entry for a kind that the registry does not hold, and does not throw', () => {
    const graph = {
      elements: {
        alpha: [testNode('alpha', 'a1')],
        mystery: [testNode('mystery', 'm1')],
      },
    }

    const labels = elementLabels(graph, registry)

    expect([...labels.keys()]).toEqual(['alpha:a1'])
  })
})

function stackNode(chimneyId: string, floorId: string): ChimneySceneNode {
  return sceneNode<ChimneySceneNode>(
    {
      id: `chimney:${chimneyId}:${floorId}`,
      kind: 'chimney',
      chimneyId,
      floorId,
      corners: [...SQUARE] as ChimneySceneNode['corners'],
      bottom: 0,
      top: 6000,
      surface: { kind: 'chimney', chimneyId },
      roofOver: false,
    },
    { kind: 'chimney', id: chimneyId },
  )
}

describe('elementLabels for a stack that rises through two floors', () => {
  const registry = createElementKindRegistry([chimneyKind])

  it.each([
    [
      'the lower floor first',
      [
        stackNode('stack-a', FIRST_FLOOR),
        stackNode('stack-a', SECOND_FLOOR),
        stackNode('stack-b', SECOND_FLOOR),
      ],
    ],
    [
      'the upper floor first',
      [
        stackNode('stack-a', SECOND_FLOOR),
        stackNode('stack-a', FIRST_FLOOR),
        stackNode('stack-b', FIRST_FLOOR),
      ],
    ],
  ])(
    'gives the stack one entry, Chimney 1, and the second stack Chimney 2, with %s',
    (_, nodes) => {
      const labels = elementLabels({ elements: { chimney: nodes } }, registry)

      expect(labels).toEqual(
        new Map([
          ['chimney:stack-a', 'Chimney 1'],
          ['chimney:stack-b', 'Chimney 2'],
        ]),
      )
    },
  )
})

function opening(id: string, type: string): OpeningSceneNode {
  return sceneNode<OpeningSceneNode>({
    id: `opening:${id}`,
    kind: 'opening',
    floorId: 'demo',
    type,
    center: { x: 0, y: 0 },
    along: { x: 1, y: 0 },
    normal: { x: 0, y: 1 },
    width: 900,
    height: 2032,
    sillHeight: 0,
    hostThickness: 120,
    orientation: { hinge: 'start', facing: 'positive' },
  })
}

function stair(id: string, runType: StairRunType): StairSceneNode {
  return sceneNode<StairSceneNode>({
    id: `stair:${id}`,
    kind: 'stair',
    floorId: 'demo',
    runType,
    position: { x: 0, y: 0 },
    width: 900,
    length: 3000,
    rotation: 0,
    wellFloorId: 'demo',
  })
}

function piece(id: string, contentHash: string, name?: string): FurnitureSceneNode {
  return sceneNode<FurnitureSceneNode>({
    id: `furniture:${id}`,
    kind: 'furniture',
    floorId: 'demo',
    footprintCorners: [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 1 },
      { x: 0, y: 1 },
    ],
    elevationZ: 0,
    height: 800,
    assetRef: { scope: 'project', contentHash },
    ...(name === undefined ? {} : { name }),
  })
}

function room(id: string, name?: string): RoomSceneNode {
  return sceneNode<RoomSceneNode>({
    id: `room:${id}`,
    kind: 'room',
    floorId: 'demo',
    polygon: SQUARE,
    clearPolygon: SQUARE,
    area: SQUARE_AREA_MM2,
    ...(name === undefined ? {} : { name }),
  })
}

describe('elementLabels with the built-in kinds', () => {
  const graph = sceneGraph({
    openings: [
      opening('door-a', 'single-swing-door'),
      opening('window-a', 'double-hung-window'),
      opening('door-b', 'single-swing-door'),
    ],
    stairs: [stair('a', 'straight'), stair('b', 'l-turn'), stair('c', 'straight')],
    furniture: [
      piece('named-armchair', 'hash-armchair', 'Reading Nook Chair'),
      piece('unnamed-armchair-a', 'hash-armchair'),
      piece('unnamed-armchair-b', 'hash-armchair'),
      piece('unnamed-settee', 'hash-settee'),
      piece('unrecognized', 'hash-unknown'),
    ],
    rooms: [room('a'), room('b', 'Kitchen')],
  })
  const assetNames = new Map([
    ['hash-armchair', 'Wingback Armchair'],
    ['hash-settee', 'Camelback Settee'],
  ])

  it('gives the text that the 3D proxies gave, and the room name for a named room', () => {
    const labels = elementLabels(graph, BUILTIN_ELEMENT_KINDS, { assetNames })

    expect(labels).toEqual(
      new Map([
        ['opening:door-a', 'Single Swing Door 1'],
        ['opening:window-a', 'Double Hung Window 1'],
        ['opening:door-b', 'Single Swing Door 2'],
        ['stair:a', 'Straight Stair 1'],
        ['stair:b', 'L Turn Stair 1'],
        ['stair:c', 'Straight Stair 2'],
        ['furniture:named-armchair', 'Reading Nook Chair'],
        ['furniture:unnamed-armchair-a', 'Wingback Armchair 1'],
        ['furniture:unnamed-armchair-b', 'Wingback Armchair 2'],
        ['furniture:unnamed-settee', 'Camelback Settee 1'],
        ['furniture:unrecognized', 'Furniture 5'],
        ['room:a', 'Room 1'],
        ['room:b', 'Room Kitchen'],
      ]),
    )
  })
})
