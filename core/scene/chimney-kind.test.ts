import { describe, expect, it, vi } from 'vitest'
import { NO_ROOF_OVER } from '../chimney/chimney-extent'
import { BUILTIN_ELEMENT_KINDS } from '../elements/builtin-kinds'
import {
  createElementKindRegistry,
  type ElementKind,
  type NodeDeriver,
} from '../elements/element-kind'
import { expectKindToCarry, testElementKind } from '../elements/element-kind-test-support'
import type { ElementSceneNode } from '../elements/element-scene-node'
import { createChimney, createEmptyProject, createFloor, createWall } from '../model/factories'
import type { Project } from '../model/types'
import { chimneyEdit } from './chimney-edit'
import { chimneyHit } from './chimney-hit'
import { CHIMNEY_KIND_ID, chimneyKind } from './chimney-kind'
import { chimneyLabel } from './chimney-label'
import { chimneyPlanPrimitives } from './chimney-plan-primitives'
import { deriveChimneyNodes } from './chimney-scene-node'
import { nodesOf } from './nodes-of'
import { deriveSceneGraph } from './scene-graph'
import { createSceneGraphDeriver } from './scene-graph-deriver'

const FIRST = 'floor-first'
const SECOND = 'floor-second'
const SECOND_ELEVATION = 3000
const MARKER_KIND_ID = 'marker'

function houseWithFloors(): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  project.floors = [
    createFloor('First', { id: FIRST, elevation: 0 }),
    createFloor('Second', { id: SECOND, elevation: SECOND_ELEVATION }),
  ]
  return project
}

function stackAcrossTwoFloors(): Project {
  const project = houseWithFloors()
  project.chimneys = [
    createChimney({ id: 'stack', position: { x: 1000, y: 1000 }, baseFloorId: FIRST }),
  ]
  return project
}

function withWallOnFirstFloor(project: Project): Project {
  const wall = createWall({ x: 0, y: 0 }, { x: 1000, y: 0 }, { id: 'wall' })
  return {
    ...project,
    floors: project.floors.map((floor) =>
      floor.id === FIRST ? { ...floor, walls: [wall] } : floor,
    ),
  }
}

function markerNode(): ElementSceneNode {
  return {
    id: `${MARKER_KIND_ID}:m1`,
    kind: MARKER_KIND_ID,
    element: { kind: MARKER_KIND_ID, id: 'm1' },
    floorId: FIRST,
  }
}

function markerKind(deriver: NodeDeriver<ElementSceneNode>): ElementKind {
  return testElementKind({ id: MARKER_KIND_ID, createNodeDeriver: () => deriver })
}

describe('the chimney element kind', () => {
  it('is registered under the chimney kind id', () => {
    expect(chimneyKind.id).toBe(CHIMNEY_KIND_ID)
    expect(CHIMNEY_KIND_ID).toBe('chimney')
  })

  it('holds the nodes of a stack across two floors at the chimney kind of the scene graph', () => {
    const project = stackAcrossTwoFloors()

    const nodes = nodesOf(deriveSceneGraph(project), chimneyKind)

    expect(nodes).toHaveLength(2)
    expect(nodes).toEqual(deriveChimneyNodes(project, NO_ROOF_OVER))
  })

  it('gives the plan primitives that the chimney function gives for the same node and floor', () => {
    const [node] = nodesOf(deriveSceneGraph(stackAcrossTwoFloors()), chimneyKind)
    if (node === undefined) throw new Error('the stack has no node')
    const context = { floorId: node.floorId }

    expect(chimneyKind.planPrimitives(node, context)).toEqual(chimneyPlanPrimitives(node, context))
    expect(chimneyKind.planPrimitives(node, context)).toHaveLength(1)
  })

  it('carries the hit fields and the label of a stack', () => {
    const nodes = nodesOf(deriveSceneGraph(stackAcrossTwoFloors()), chimneyKind)

    expectKindToCarry({
      kind: chimneyKind,
      hit: chimneyHit,
      label: chimneyLabel,
      nodes,
      edit: chimneyEdit,
    })
  })

  it('leaves the chimney kind and the chimneys field out of a graph with no stack', () => {
    const graph = deriveSceneGraph(houseWithFloors())

    expect('chimney' in graph.elements).toBe(false)
    expect('chimneys' in graph).toBe(false)
  })
})

describe('deriveSceneGraph with a custom registry of element kinds', () => {
  it('holds the nodes of the registered kind and no chimney nodes', () => {
    const marker = markerNode()
    const registry = createElementKindRegistry([markerKind(() => [marker])])

    const graph = deriveSceneGraph(stackAcrossTwoFloors(), registry)

    expect(graph.elements[MARKER_KIND_ID]).toEqual([marker])
    expect('chimney' in graph.elements).toBe(false)
  })

  it('gives the kind deriver the project and the plan geometry of the graph', () => {
    const derive = vi.fn<NodeDeriver<ElementSceneNode>>(() => [])
    const project = stackAcrossTwoFloors()

    const graph = deriveSceneGraph(project, createElementKindRegistry([markerKind(derive)]))

    expect(derive).toHaveBeenCalledTimes(1)
    const [givenProject, context] = derive.mock.calls[0] ?? []
    expect(givenProject).toBe(project)
    expect(graph.planGeometry).toBeDefined()
    expect(context?.planGeometry).toBe(graph.planGeometry)
  })
})

describe('createSceneGraphDeriver with a registry of element kinds', () => {
  it('makes one node deriver for each kind, however many projects it derives', () => {
    const createMarkerDeriver = vi.fn(() => () => [])
    const marker: ElementKind = testElementKind({
      id: MARKER_KIND_ID,
      createNodeDeriver: createMarkerDeriver,
    })
    const createChimneyDeriver = vi.fn(() => chimneyKind.createNodeDeriver())
    const chimney: ElementKind = { ...chimneyKind, createNodeDeriver: createChimneyDeriver }
    const { derive } = createSceneGraphDeriver(createElementKindRegistry([chimney, marker]))
    const project = stackAcrossTwoFloors()

    derive(project)
    derive(withWallOnFirstFloor(project))
    derive(houseWithFloors())

    expect(createChimneyDeriver).toHaveBeenCalledTimes(1)
    expect(createMarkerDeriver).toHaveBeenCalledTimes(1)
  })

  it('keeps the chimney array after an edit that touches no stack', () => {
    const { derive } = createSceneGraphDeriver(BUILTIN_ELEMENT_KINDS)
    const project = stackAcrossTwoFloors()
    const first = derive(project)

    const second = derive(withWallOnFirstFloor(project))

    expect(nodesOf(first, chimneyKind).length).toBeGreaterThan(0)
    expect(nodesOf(second, chimneyKind)).toBe(nodesOf(first, chimneyKind))
  })
})
