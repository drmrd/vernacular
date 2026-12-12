import { describe, expect, it } from 'vitest'
import type { ElementKind } from '../elements/element-kind'
import { linePath } from '../geometry/wall-path'
import { nodesOf } from './nodes-of'
import type { RoomSceneNode, WallSceneNode } from './scene-graph'
import { sceneNode } from './scene-node-test-support'

const wallKind: ElementKind<WallSceneNode> = {
  id: 'wall',
  createNodeDeriver: () => () => [],
  planPrimitives: () => [],
}
const roomKind: ElementKind<RoomSceneNode> = {
  id: 'room',
  createNodeDeriver: () => () => [],
  planPrimitives: () => [],
}

function wall(id: string): WallSceneNode {
  return sceneNode<WallSceneNode>({
    id: `wall:${id}`,
    kind: 'wall',
    floorId: 'g',
    path: linePath({ x: 0, y: 0 }, { x: 1000, y: 0 }),
    thickness: 100,
  })
}

describe('nodesOf', () => {
  it('gives the nodes the graph holds for the kind', () => {
    const walls = [wall('w1'), wall('w2')]

    expect(nodesOf({ elements: { wall: walls } }, wallKind)).toBe(walls)
  })

  it('gives an empty array for a kind the graph holds no nodes for', () => {
    expect(nodesOf({ elements: { wall: [wall('w1')] } }, roomKind)).toEqual([])
  })

  it('gives the same empty array on every call for a kind with no nodes', () => {
    const first = nodesOf({ elements: {} }, roomKind)

    expect(nodesOf({ elements: {} }, roomKind)).toBe(first)
    expect(nodesOf({ elements: {} }, wallKind)).toBe(first)
  })
})
