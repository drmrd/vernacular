import { describe, expect, it } from 'vitest'
import { linePath, type UnderlaySceneNode, type WallSceneNode } from '../../core'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'
import { withoutBackdrop } from './plan-backdrop'

const WALL_THICKNESS_MM = 114

const wall = sceneNode<WallSceneNode>({
  id: 'wall:a',
  kind: 'wall',
  floorId: 'g',
  path: linePath({ x: 0, y: 0 }, { x: 4000, y: 0 }),
  thickness: WALL_THICKNESS_MM,
})

const underlay = sceneNode<UnderlaySceneNode>({
  id: 'underlay:u',
  kind: 'underlay',
  floorId: 'g',
  source: { kind: 'raster', image: { scope: 'project', contentHash: 'deadbeef' } },
  width: 100,
  height: 80,
  placement: { offset: { x: 500, y: 2000 }, millimetersPerPixel: 10, rotation: 0 },
  opacity: 1,
  visible: true,
})

describe('withoutBackdrop', () => {
  it('drops the underlays from the graph and from its elements by kind', () => {
    const graph = sceneGraph({ walls: [wall], underlays: [underlay] })

    const framed = withoutBackdrop(graph)

    expect(framed.underlays).toEqual([])
    expect(framed.elements['underlay']).toBeUndefined()
  })

  it('keeps every other element of the graph', () => {
    const graph = sceneGraph({ walls: [wall], underlays: [underlay] })

    const framed = withoutBackdrop(graph)

    expect(framed.walls).toEqual([wall])
    expect(framed.elements['wall']).toEqual([wall])
  })

  it('leaves the graph it was given unchanged', () => {
    const graph = sceneGraph({ walls: [wall], underlays: [underlay] })

    withoutBackdrop(graph)

    expect(graph.underlays).toEqual([underlay])
    expect(graph.elements['underlay']).toEqual([underlay])
  })
})
