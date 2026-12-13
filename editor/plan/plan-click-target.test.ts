import { describe, expect, it } from 'vitest'

import {
  createFurnitureInstance,
  linePath,
  type DimensionSceneNode,
  type FurnitureInstance,
  type RoomSceneNode,
  type SceneGraph,
  type UnderlaySceneNode,
  type WallSceneNode,
} from '../../core'

import { planClickTarget } from './plan-click-target'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'

const WALL_THICKNESS_MM = 114

function wall(
  id: string,
  start: { x: number; y: number },
  end: { x: number; y: number },
): WallSceneNode {
  return sceneNode<WallSceneNode>({
    id,
    kind: 'wall',
    floorId: 'g',
    path: linePath(start, end),
    thickness: WALL_THICKNESS_MM,
  })
}

function room(id: string, polygon: { x: number; y: number }[]): RoomSceneNode {
  return sceneNode<RoomSceneNode>({
    id,
    kind: 'room',
    floorId: 'g',
    polygon,
    area: 0,
    clearPolygon: polygon,
  })
}

function dimension(
  id: string,
  start: { x: number; y: number },
  end: { x: number; y: number },
): DimensionSceneNode {
  return sceneNode<DimensionSceneNode>({
    id,
    kind: 'dimension',
    floorId: 'g',
    start,
    end,
    offset: 0,
    length: 0,
  })
}

// Footprint spans x in [0, 2000] and y in [0, 2000] (offset is the top-left).
const underlayNode: UnderlaySceneNode = sceneNode<UnderlaySceneNode>({
  id: 'underlay:u1',
  kind: 'underlay',
  floorId: 'g',
  source: { kind: 'raster', image: { scope: 'project', contentHash: 'abc' } },
  width: 200,
  height: 200,
  placement: { offset: { x: 0, y: 2000 }, millimetersPerPixel: 10, rotation: 0 },
  opacity: 1,
  visible: true,
})

function graphWith(walls: WallSceneNode[]): SceneGraph {
  return sceneGraph({
    nodes: [],
    walls,
    rooms: [],
    underlays: [underlayNode],
    openings: [],
    dimensions: [],
    stairs: [],
    furniture: [],
  })
}

const NO_FURNITURE: readonly FurnitureInstance[] = []

function pieceAtCenter(id: string): FurnitureInstance {
  return createFurnitureInstance({
    id,
    assetRef: { scope: 'user', contentHash: 'h' },
    position: { x: 1000, y: 1000 },
    footprint: { width: 600, depth: 600 },
  })
}

describe('planClickTarget', () => {
  it('returns the element key of a furniture piece over a wall', () => {
    const graph = graphWith([wall('wall:a', { x: 0, y: 1000 }, { x: 2000, y: 1000 })])

    expect(planClickTarget(graph, [pieceAtCenter('f1')], { x: 1000, y: 1000 })).toBe('furniture:f1')
  })

  it('returns the wall id when the point lies on a wall over an underlay', () => {
    const graph = graphWith([wall('wall:a', { x: 0, y: 1000 }, { x: 1000, y: 1000 })])

    expect(planClickTarget(graph, NO_FURNITURE, { x: 500, y: 1000 })).toBe('wall:a')
  })

  it('returns the underlay node id when the point is over only an underlay', () => {
    const graph = graphWith([wall('wall:a', { x: 0, y: 1000 }, { x: 1000, y: 1000 })])

    expect(planClickTarget(graph, NO_FURNITURE, { x: 1500, y: 1000 })).toBe('underlay:u1')
  })

  it('returns null when the point is over nothing', () => {
    const graph = graphWith([])

    expect(planClickTarget(graph, NO_FURNITURE, { x: 9000, y: 9000 })).toBeNull()
  })

  it('resolves to the room beneath a dimension when the dimensions overlay is hidden', () => {
    const graph: SceneGraph = sceneGraph({
      nodes: [],
      walls: [],
      rooms: [
        room('room:a', [
          { x: 0, y: 0 },
          { x: 4000, y: 0 },
          { x: 4000, y: 4000 },
          { x: 0, y: 4000 },
        ]),
      ],
      underlays: [],
      openings: [],
      dimensions: [dimension('dimension:d1', { x: 0, y: 2000 }, { x: 4000, y: 2000 })],
      stairs: [],
      furniture: [],
    })

    expect(
      planClickTarget(graph, NO_FURNITURE, { x: 2000, y: 2000 }, { dimensionsVisible: false }),
    ).toBe('room:a')
  })
})
