import { describe, expect, it } from 'vitest'
import {
  BUILTIN_ELEMENT_KINDS,
  createElementKindRegistry,
  elementKey,
  type DimensionSceneNode,
  type ElementKindRegistry,
  type ElementSceneNode,
  type FurnitureSceneNode,
  type OpeningSceneNode,
  type PlanBounds,
  type Point,
  type RoomSceneNode,
  type StairSceneNode,
  type UnderlaySceneNode,
} from '../../core'
import { testElementKind } from '../../core/elements/element-kind-test-support'
import { around, sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'
import type { PreviewSegment } from './draw-plan'
import { moveGhostSegments, type MoveGhostScene } from './move-ghost'
import { selectionGhostSegments } from './selection-entities'
import { porch, roof, stack, stair, underlay, wall } from './selection-move-test-support'

const BOX_SIDE_COUNT = 4
const WALL_THICKNESS_MM = 114

const dimension = sceneNode<DimensionSceneNode>({
  id: 'dimension:d',
  kind: 'dimension',
  floorId: 'g',
  start: { x: 0, y: 3000 },
  end: { x: 4000, y: 3000 },
  offset: 0,
  length: 4000,
})

const furniture = sceneNode<FurnitureSceneNode>({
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
})

const room = sceneNode<RoomSceneNode>({
  id: 'room:r',
  kind: 'room',
  floorId: 'g',
  polygon: [
    { x: 0, y: 0 },
    { x: 4000, y: 0 },
    { x: 4000, y: 4000 },
    { x: 0, y: 4000 },
  ],
  area: 0,
  clearPolygon: [
    { x: 0, y: 0 },
    { x: 4000, y: 0 },
    { x: 4000, y: 4000 },
    { x: 0, y: 4000 },
  ],
})

const opening = sceneNode<OpeningSceneNode>({
  id: 'opening:o',
  kind: 'opening',
  floorId: 'g',
  type: 'single-swing-door',
  center: { x: 1500, y: 2000 },
  along: { x: 1, y: 0 },
  normal: { x: 0, y: 1 },
  width: 800,
  height: 2032,
  sillHeight: 0,
  hostThickness: WALL_THICKNESS_MM,
  orientation: { hinge: 'start', facing: 'positive' },
})

const isStair = (node: ElementSceneNode): node is StairSceneNode => node.kind === 'stair'
const isFurniture = (node: ElementSceneNode): node is FurnitureSceneNode =>
  node.kind === 'furniture'
const isUnderlay = (node: ElementSceneNode): node is UnderlaySceneNode => node.kind === 'underlay'
const isOpening = (node: ElementSceneNode): node is OpeningSceneNode => node.kind === 'opening'
const isRoom = (node: ElementSceneNode): node is RoomSceneNode => node.kind === 'room'

function sceneOf(
  elements: Record<string, readonly ElementSceneNode[]>,
  hiddenNodeIds: ReadonlySet<string> = new Set(),
  kinds: ElementKindRegistry = BUILTIN_ELEMENT_KINDS,
): MoveGhostScene {
  // The scene graph derives these kinds from its named fields, not from `elements`.
  const named = <Node extends ElementSceneNode>(
    kindId: string,
    isKind: (node: ElementSceneNode) => node is Node,
  ): Node[] => (elements[kindId] ?? []).filter(isKind)
  return {
    graph: sceneGraph({
      walls: [wall],
      dimensions: [dimension],
      stairs: named('stair', isStair),
      furniture: named('furniture', isFurniture),
      underlays: named('underlay', isUnderlay),
      openings: named('opening', isOpening),
      rooms: named('room', isRoom),
      elements,
    }),
    kinds,
    hiddenNodeIds,
  }
}

function boundsOf(node: ElementSceneNode, kinds = BUILTIN_ELEMENT_KINDS): PlanBounds {
  return kinds.kind(node.kind)!.bounds(node)
}

function cornersOf({ min, max }: PlanBounds): Point[] {
  return [min, { x: max.x, y: min.y }, max, { x: min.x, y: max.y }]
}

/** Passes when the four segments walk once around `bounds`, starting at its low corner. */
function expectBoxOutlineOf(segments: readonly PreviewSegment[], bounds: PlanBounds): void {
  const corners = cornersOf(bounds)
  expect(segments).toHaveLength(BOX_SIDE_COUNT)
  expect(segments[0]!.start).toEqual(bounds.min)
  segments.forEach((segment, position) => {
    expect(segment.end).toEqual(segments[(position + 1) % BOX_SIDE_COUNT]!.start)
  })
  expect(corners).toEqual(expect.arrayContaining(segments.map((segment) => segment.start)))
  expect(new Set(segments.map(({ start }) => `${start.x},${start.y}`)).size).toBe(BOX_SIDE_COUNT)
}

function selectionOf(...nodes: readonly ElementSceneNode[]): ReadonlySet<string> {
  return new Set(nodes.map((node) => elementKey(node.element)))
}

describe('moveGhostSegments', () => {
  it('gives a selected wall and dimension exactly the segments the wall and dimension ghost gives', () => {
    const scene = sceneOf({})
    const selectedIds = selectionOf(wall, dimension)

    const segments = moveGhostSegments(scene, selectedIds)

    expect(segments).toEqual(selectionGhostSegments(scene.graph, selectedIds))
    expect(segments).toHaveLength(2)
  })

  it('adds the four sides of a selected chimney stack after the wall segments', () => {
    const scene = sceneOf({ chimney: [stack] })
    const selectedIds = selectionOf(wall, stack)

    const segments = moveGhostSegments(scene, selectedIds)

    const wallSegments = selectionGhostSegments(scene.graph, selectedIds)
    expect(wallSegments).toHaveLength(1)
    expect(segments.slice(0, wallSegments.length)).toEqual(wallSegments)
    expectBoxOutlineOf(segments.slice(wallSegments.length), boundsOf(stack))
  })

  it('starts a lone stack ghost at the low corner of its bounds, the snap anchor of the drag', () => {
    const segments = moveGhostSegments(sceneOf({ chimney: [stack] }), selectionOf(stack))

    expectBoxOutlineOf(segments, boundsOf(stack))
    expect(segments[0]!.start).toEqual({ x: 1900, y: 1900 })
  })

  it.each([
    ['roof', 'roof', roof],
    ['porch', 'porch', porch],
    ['stair', 'stair', stair],
    ['furniture piece', 'furniture', furniture],
    ['underlay', 'underlay', underlay],
  ] as const)('gives a selected %s the four sides of its bounds', (_name, kindId, node) => {
    const segments = moveGhostSegments(sceneOf({ [kindId]: [node] }), selectionOf(node))

    expectBoxOutlineOf(segments, boundsOf(node))
  })

  it.each([
    ['opening', 'opening', opening],
    ['room', 'room', room],
  ] as const)('gives a selected %s no segments, as its kind cannot move', (_name, kindId, node) => {
    const segments = moveGhostSegments(sceneOf({ [kindId]: [node] }), selectionOf(node))

    expect(segments).toEqual([])
  })

  it('gives a hidden node of a kind drawn as a box no segments', () => {
    const scene = sceneOf({ stair: [stair] }, new Set([stair.id]))

    expect(moveGhostSegments(scene, selectionOf(stair))).toHaveLength(0)
  })

  it('gives a box only to selected nodes', () => {
    const scene = sceneOf({ stair: [stair], furniture: [furniture] })

    const segments = moveGhostSegments(scene, selectionOf(furniture))

    expectBoxOutlineOf(segments, boundsOf(furniture))
  })

  it('gives a stack that crosses two floors one box, for the node the plan draws', () => {
    const upperSegment = {
      ...stack,
      id: 'chimney:stack:upper',
      floorId: 'upper',
      corners: [
        { x: 2900, y: 2900 },
        { x: 3100, y: 2900 },
        { x: 3100, y: 3100 },
        { x: 2900, y: 3100 },
      ],
    } satisfies typeof stack
    const scene = sceneOf({ chimney: [stack, upperSegment] }, new Set([upperSegment.id]))

    const segments = moveGhostSegments(scene, selectionOf(stack))

    expectBoxOutlineOf(segments, boundsOf(stack))
  })

  describe('with a fake element kind', () => {
    const fakeNode: ElementSceneNode = {
      id: 'fake:one',
      kind: 'fake',
      element: { kind: 'fake', id: 'one' },
      floorId: 'g',
    }
    const fakeBounds = around({ x: 700, y: 800 }, 50)

    function fakeKinds(movable: boolean): ElementKindRegistry {
      return createElementKindRegistry([
        testElementKind({
          id: 'fake',
          bounds: () => fakeBounds,
          ...(movable ? { translate: (project) => project } : {}),
        }),
      ])
    }

    it('gives a node of a kind with translate a box', () => {
      const scene = sceneOf({ fake: [fakeNode] }, new Set(), fakeKinds(true))

      const segments = moveGhostSegments(scene, selectionOf(fakeNode))

      expectBoxOutlineOf(segments, fakeBounds)
    })

    it('gives a node of the same kind without translate no box', () => {
      const scene = sceneOf({ fake: [fakeNode] }, new Set(), fakeKinds(false))

      expect(moveGhostSegments(scene, selectionOf(fakeNode))).toHaveLength(0)
    })
  })
})
