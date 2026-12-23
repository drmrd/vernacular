import { describe, expect, it } from 'vitest'
import { bayHouseWallNodes, frontWindowNode } from '../bay/bay-scene-nodes-test-support'
import { BUILTIN_ELEMENT_KINDS } from '../elements/builtin-kinds'
import { createElementKindRegistry } from '../elements/element-kind'
import { testElementKind } from '../elements/element-kind-test-support'
import { linePath } from '../geometry/wall-path'
import { elementLabels } from './element-labels'
import type { OpeningSceneNode, WallSceneNode } from './scene-graph'
import { sceneGraph, sceneNode } from './scene-node-test-support'

const upperWall = sceneNode<WallSceneNode>({
  id: 'wall:upper',
  kind: 'wall',
  floorId: 'upper',
  path: linePath({ x: 0, y: 0 }, { x: 8000, y: 0 }),
  thickness: 150,
})
const upperWindow = sceneNode<OpeningSceneNode>({
  ...frontWindowNode(),
  id: 'opening:upper-window',
  floorId: 'upper',
  hostWallId: 'upper',
})

/** A ground floor with a bay and, above it, a floor with one wall and one window. */
const graph = sceneGraph({
  walls: [...bayHouseWallNodes(), upperWall],
  openings: [frontWindowNode(), upperWindow],
})

describe('the labels of a graph with a bay', () => {
  it('number the drawn walls and openings as they would with no bay', () => {
    const labels = elementLabels(graph, BUILTIN_ELEMENT_KINDS)

    expect(graph.walls).toHaveLength(8)
    expect(labels.get('wall:upper')).toBe('Wall 5')
    expect(labels.get('opening:upper-window')).toBe('Double Hung Window 1')
  })

  it('give a bay no name of a wall or of a window, because its parts are no elements', () => {
    const labels = elementLabels(graph, BUILTIN_ELEMENT_KINDS)

    expect([...labels.keys()]).not.toContain('bay:bay-1')
  })

  it('take the name of a bay from a node of its own kind', () => {
    const bayKind = testElementKind({ id: 'bay', label: (_, index) => `Bay window ${index + 1}` })
    const [wallKind] = BUILTIN_ELEMENT_KINDS.kinds
    const kinds = createElementKindRegistry([bayKind, wallKind!])
    const bayNode = {
      id: 'bay:bay-1',
      kind: 'bay',
      element: { kind: 'bay', id: 'bay-1' },
      floorId: 'ground',
    }

    const labels = elementLabels({ elements: { wall: graph.walls, bay: [bayNode] } }, kinds)

    expect(labels.get('bay:bay-1')).toBe('Bay window 1')
  })
})
