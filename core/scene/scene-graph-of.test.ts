import { describe, expect, it } from 'vitest'
import { linePath } from '../geometry/wall-path'
import type { RoomSceneNode, WallSceneNode } from './scene-graph'
import { deriveSceneGraph } from './scene-graph'
import { twoStoreyProject } from './scene-graph-parity-fixtures'
import { sceneGraphOf, type SceneGraphParts } from './scene-graph-of'
import { sceneGraph, sceneNode } from './scene-node-test-support'

function wall(id: string): WallSceneNode {
  return sceneNode<WallSceneNode>({
    id: `wall:${id}`,
    kind: 'wall',
    floorId: 'g',
    path: linePath({ x: 0, y: 0 }, { x: 1000, y: 0 }),
    thickness: 100,
  })
}

function room(id: string): RoomSceneNode {
  const polygon = [
    { x: 0, y: 0 },
    { x: 1000, y: 0 },
    { x: 1000, y: 1000 },
  ]
  return sceneNode<RoomSceneNode>({
    id: `room:${id}`,
    kind: 'room',
    floorId: 'g',
    polygon,
    clearPolygon: polygon,
    area: 0,
  })
}

function emptyParts(): SceneGraphParts {
  return {
    nodes: [],
    walls: [],
    rooms: [],
    underlays: [],
    openings: [],
    dimensions: [],
    stairs: [],
    furniture: [],
  }
}

const NAMED_ARRAYS = [
  ['wall', 'walls'],
  ['room', 'rooms'],
  ['underlay', 'underlays'],
  ['opening', 'openings'],
  ['dimension', 'dimensions'],
  ['stair', 'stairs'],
  ['furniture', 'furniture'],
  ['chimney', 'chimneys'],
] as const

describe('sceneGraphOf', () => {
  it('holds the walls and the rooms at their kinds, as the same arrays, and no key for an empty kind', () => {
    const walls = [wall('w1'), wall('w2')]
    const rooms = [room('r1')]

    const graph = sceneGraphOf({ ...emptyParts(), walls, rooms })

    expect(graph.elements.wall).toBe(walls)
    expect(graph.elements.room).toBe(rooms)
    expect(Object.keys(graph.elements).sort()).toEqual(['room', 'wall'])
  })

  it('keeps an extra kind as the same array', () => {
    const marked = [wall('w1')]

    const graph = sceneGraphOf({ ...emptyParts(), elements: { marker: marked } })

    expect(graph.elements.marker).toBe(marked)
  })

  it('leaves out an extra kind that holds no nodes', () => {
    const graph = sceneGraphOf({ ...emptyParts(), elements: { marker: [] } })

    expect('marker' in graph.elements).toBe(false)
  })

  it('drops the dimension kind when its array is emptied and keeps every other kind as the same array', () => {
    const graph = deriveSceneGraph(twoStoreyProject())
    expect(graph.elements.dimension?.length).toBeGreaterThan(0)

    const scoped = sceneGraphOf({ ...graph, dimensions: [] })

    expect('dimension' in scoped.elements).toBe(false)
    for (const [kind, nodes] of Object.entries(graph.elements)) {
      if (kind !== 'dimension') {
        expect(scoped.elements[kind]).toBe(nodes)
      }
    }
  })

  it('holds the chimney nodes at the chimney kind as the same array', () => {
    const { chimneys = [] } = deriveSceneGraph(twoStoreyProject())
    expect(chimneys.length).toBeGreaterThan(0)

    const graph = sceneGraphOf({ ...emptyParts(), chimneys })

    expect(graph.elements.chimney).toBe(chimneys)
  })
})

describe('deriveSceneGraph', () => {
  it('holds every non-empty named array at its kind as the same array', () => {
    const graph = deriveSceneGraph(twoStoreyProject())
    const held: string[] = []

    for (const [kind, field] of NAMED_ARRAYS) {
      const nodes: readonly unknown[] | undefined = graph[field]
      if (nodes !== undefined && nodes.length > 0) {
        expect(graph.elements[kind]).toBe(nodes)
        held.push(kind)
      } else {
        expect(kind in graph.elements).toBe(false)
      }
    }
    expect(held.length).toBeGreaterThan(0)
    expect(Object.keys(graph.elements).sort()).toEqual([...held].sort())
  })
})

describe('the sceneGraph test helper', () => {
  it('makes a graph of seven empty arrays and an empty map of kinds', () => {
    expect(sceneGraph()).toEqual({
      nodes: [],
      walls: [],
      rooms: [],
      underlays: [],
      openings: [],
      dimensions: [],
      stairs: [],
      furniture: [],
      elements: {},
    })
  })

  it('makes the graph sceneGraphOf makes from the same full parts', () => {
    const parts: SceneGraphParts = {
      ...emptyParts(),
      walls: [wall('w1')],
      rooms: [room('r1')],
    }

    expect(sceneGraph(parts)).toEqual(sceneGraphOf(parts))
  })
})
