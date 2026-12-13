import { describe, expect, it } from 'vitest'
import type { DimensionSceneNode, UnderlaySceneNode, WallSceneNode } from './scene-graph'
import { sceneGraphHasGeometry } from './scene-graph-empty'
import { emptySceneGraph } from './scene-graph-test-fixtures'
import { createElementKindRegistry } from '../elements/element-kind'
import { testElementKind } from '../elements/element-kind-test-support'
import type { ElementSceneNode } from '../elements/element-scene-node'
import { linePath } from '../geometry/wall-path'
import { createEmptyProject } from '../model/factories'
import { deriveSceneGraph } from './scene-graph'
import { sceneGraph, sceneNode } from './scene-node-test-support'

const FLOOR_ID = 'g'

const wallNode: WallSceneNode = sceneNode<WallSceneNode>({
  id: 'wall:w1',
  kind: 'wall',
  floorId: FLOOR_ID,
  path: linePath({ x: 0, y: 0 }, { x: 1000, y: 0 }),
  thickness: 100,
})

const underlayNode: UnderlaySceneNode = sceneNode<UnderlaySceneNode>({
  id: 'underlay:u1',
  kind: 'underlay',
  floorId: FLOOR_ID,
  source: { kind: 'raster', image: { scope: 'project', contentHash: 'cafef00d' } },
  width: 1000,
  height: 800,
  placement: { offset: { x: 0, y: 0 }, millimetersPerPixel: 1, rotation: 0 },
  opacity: 1,
  visible: true,
})

const dimensionNode: DimensionSceneNode = sceneNode<DimensionSceneNode>({
  id: 'dimension:d1',
  kind: 'dimension',
  floorId: FLOOR_ID,
  start: { x: 0, y: 0 },
  end: { x: 300, y: 400 },
  offset: 200,
  length: 500,
})

describe('sceneGraphHasGeometry', () => {
  it('counts renderable geometry but not underlays or dimensions as having geometry', () => {
    expect(sceneGraphHasGeometry(emptySceneGraph())).toBe(false)

    expect(sceneGraphHasGeometry(sceneGraph({ walls: [wallNode] }))).toBe(true)

    expect(
      sceneGraphHasGeometry(sceneGraph({ underlays: [underlayNode], dimensions: [dimensionNode] })),
    ).toBe(false)
  })
})

describe('sceneGraphHasGeometry with a registry of custom element kinds', () => {
  it('counts the nodes of a kind outside the built-in kinds as geometry', () => {
    const markerNode: ElementSceneNode = {
      id: 'marker:m1',
      kind: 'marker',
      element: { kind: 'marker', id: 'm1' },
      floorId: FLOOR_ID,
    }
    const registry = createElementKindRegistry([
      testElementKind({ id: 'marker', createNodeDeriver: () => () => [markerNode] }),
    ])
    const project = createEmptyProject({
      name: 'House',
      units: 'metric',
      period: 'victorian',
      appVersion: '0.1.0',
    })

    expect(sceneGraphHasGeometry(deriveSceneGraph(project, registry))).toBe(true)
  })

  it('reads a kind with no nodes as no geometry', () => {
    const graph = { ...emptySceneGraph(), elements: { marker: [], wall: [] } }

    expect(sceneGraphHasGeometry(graph)).toBe(false)
  })
})
