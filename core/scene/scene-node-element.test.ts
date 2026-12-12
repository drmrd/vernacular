import { describe, expect, it } from 'vitest'
import { elementKey } from '../elements/element-ref'
import { createChimney, createEmptyProject, createFloor } from '../model/factories'
import type { Project } from '../model/types'
import { chimneySelectionId, deriveChimneyNodes } from './chimney-scene-node'
import { deriveSceneGraph, type WallSceneNode } from './scene-graph'
import { twoStoreyProject } from './scene-graph-parity-fixtures'
import { sceneNode } from './scene-node-test-support'

const FIRST = 'floor-first'
const SECOND = 'floor-second'
const CEILING = 2700
const SECOND_ELEVATION = 3000
const NO_ROOF = () => undefined

function stackAcrossTwoFloors(): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  project.floors = [
    createFloor('First', { id: FIRST, elevation: 0, defaultCeilingHeight: CEILING }),
    createFloor('Second', {
      id: SECOND,
      elevation: SECOND_ELEVATION,
      defaultCeilingHeight: CEILING,
    }),
  ]
  project.chimneys = [
    createChimney({
      id: 'stack',
      position: { x: 1000, y: 1000 },
      width: 600,
      depth: 400,
      baseFloorId: FIRST,
      heightAboveRoof: 914,
    }),
  ]
  return project
}

describe('the element of a scene node', () => {
  it('names every wall, opening, room, stair, dimension, underlay, and furniture node by its own id and kind', () => {
    const graph = deriveSceneGraph(twoStoreyProject())
    const nodes = [
      ...graph.walls,
      ...graph.openings,
      ...graph.rooms,
      ...graph.stairs,
      ...graph.dimensions,
      ...graph.underlays,
      ...graph.furniture,
    ]

    expect(new Set(nodes.map((node) => node.kind))).toEqual(
      new Set(['wall', 'opening', 'room', 'stair', 'dimension', 'underlay', 'furniture']),
    )
    for (const node of nodes) {
      expect(elementKey(node.element)).toBe(node.id)
      expect(node.element.kind).toBe(node.kind)
    }
  })

  it('names the whole stack on each segment of a chimney that crosses two floors', () => {
    const nodes = deriveChimneyNodes(stackAcrossTwoFloors(), NO_ROOF)

    expect(nodes.map((node) => node.floorId)).toEqual([FIRST, SECOND])
    for (const node of nodes) {
      expect(node.element).toEqual({ kind: 'chimney', id: 'stack' })
      expect(elementKey(node.element)).toBe(chimneySelectionId('stack'))
    }
  })

  it('leaves the floor node without an element', () => {
    const [floorNode] = deriveSceneGraph(twoStoreyProject()).nodes

    expect(floorNode).toBeDefined()
    expect(floorNode).not.toHaveProperty('element')
  })
})

describe('sceneNode', () => {
  const fields: Omit<WallSceneNode, 'element'> = {
    id: 'wall:w1',
    kind: 'wall',
    floorId: 'f1',
    path: { kind: 'line', start: { x: 0, y: 0 }, end: { x: 1000, y: 0 } },
    thickness: 100,
  }

  it('names the element after the id, split at its first colon', () => {
    expect(sceneNode<WallSceneNode>(fields).element).toEqual({ kind: 'wall', id: 'w1' })
  })

  it('takes the element it is given in place of the one from the id', () => {
    const node = sceneNode<WallSceneNode>(fields, { kind: 'wall', id: 'other' })

    expect(node.element).toEqual({ kind: 'wall', id: 'other' })
  })
})
