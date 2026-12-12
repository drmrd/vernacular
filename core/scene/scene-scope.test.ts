import { describe, expect, it } from 'vitest'
import type { ElementSceneNode } from '../elements/element-scene-node'
import { linePath } from '../geometry/wall-path'
import { createFloor } from '../model/factories'
import { deriveFloorPlanGeometry } from '../topology/floor-plan-geometry'
import type { RoomSceneNode, SceneGraph, SceneNode, WallSceneNode } from './scene-graph'
import { scopeSceneGraph } from './scene-scope'
import { sceneGraph, sceneNode } from './scene-node-test-support'

const FIRST = 'f1'
const SECOND = 'f2'
const GRADE_MM = -450

const keepsFirst = (floorId: string) => floorId === FIRST
const keepsNothing = () => false
const keepsEverything = () => true

function floorNode(floorId: string): SceneNode {
  return { id: `floor:${floorId}`, kind: 'floor', name: floorId, elevation: 0 }
}

function wallOn(floorId: string): WallSceneNode {
  return sceneNode<WallSceneNode>({
    id: `wall:${floorId}`,
    kind: 'wall',
    floorId,
    path: linePath({ x: 0, y: 0 }, { x: 1000, y: 0 }),
    thickness: 100,
  })
}

function roomOn(floorId: string): RoomSceneNode {
  const polygon = [
    { x: 0, y: 0 },
    { x: 1000, y: 0 },
    { x: 1000, y: 1000 },
  ]
  return sceneNode<RoomSceneNode>({
    id: `room:${floorId}`,
    kind: 'room',
    floorId,
    polygon,
    clearPolygon: polygon,
    area: 0,
  })
}

function markerOn(floorId: string): ElementSceneNode {
  return {
    id: `marker:${floorId}`,
    kind: 'marker',
    element: { kind: 'marker', id: floorId },
    floorId,
  }
}

function twoFloorGraph(): SceneGraph {
  return {
    ...sceneGraph({
      nodes: [floorNode(FIRST), floorNode(SECOND)],
      walls: [wallOn(FIRST), wallOn(SECOND)],
      rooms: [roomOn(FIRST), roomOn(SECOND)],
      elements: { marker: [markerOn(FIRST), markerOn(SECOND)] },
    }),
    gradeElevation: GRADE_MM,
    planGeometry: [
      deriveFloorPlanGeometry(createFloor('One', { id: FIRST })),
      deriveFloorPlanGeometry(createFloor('Two', { id: SECOND })),
    ],
  }
}

describe('scopeSceneGraph', () => {
  it('keeps the floor node and the named arrays of the floors the rule keeps', () => {
    const graph = twoFloorGraph()

    const scoped = scopeSceneGraph(graph, keepsFirst)

    expect(scoped.nodes).toEqual([graph.nodes[0]])
    expect(scoped.walls).toEqual([graph.walls[0]])
    expect(scoped.rooms).toEqual([graph.rooms[0]])
  })

  it('keeps the plan geometry entry of the floors the rule keeps', () => {
    const graph = twoFloorGraph()

    const scoped = scopeSceneGraph(graph, keepsFirst)

    expect(scoped.planGeometry).toEqual([graph.planGeometry?.[0]])
    expect(scoped.planGeometry?.[0]).toBe(graph.planGeometry?.[0])
  })

  it('keeps the nodes of every element kind on the kept floors, including a kind it does not know', () => {
    const graph = twoFloorGraph()

    const scoped = scopeSceneGraph(graph, keepsFirst)

    expect(scoped.elements.marker).toEqual([markerOn(FIRST)])
    expect(scoped.elements.wall).toEqual(scoped.walls)
    expect(scoped.elements.room).toEqual(scoped.rooms)
  })

  it('holds the walls under their kind as the same array as the walls field', () => {
    const scoped = scopeSceneGraph(twoFloorGraph(), keepsFirst)

    expect(scoped.elements.wall).toBe(scoped.walls)
  })

  it('leaves no key for a kind that has no node on a kept floor', () => {
    const graph = sceneGraph({
      nodes: [floorNode(FIRST), floorNode(SECOND)],
      walls: [wallOn(FIRST)],
      elements: { marker: [markerOn(SECOND)] },
    })

    const scoped = scopeSceneGraph(graph, keepsFirst)

    expect('marker' in scoped.elements).toBe(false)
    expect(Object.keys(scoped.elements)).toEqual(['wall'])
  })

  it('gives no nodes, no element kinds, and the same grade elevation when the rule keeps no floor', () => {
    const scoped = scopeSceneGraph(twoFloorGraph(), keepsNothing)

    expect(scoped.nodes).toEqual([])
    expect(scoped.walls).toEqual([])
    expect(scoped.rooms).toEqual([])
    expect(scoped.elements).toEqual({})
    expect(scoped.gradeElevation).toBe(GRADE_MM)
  })

  it('keeps the same node objects when the rule keeps every floor', () => {
    const graph = twoFloorGraph()

    const scoped = scopeSceneGraph(graph, keepsEverything)

    expect(scoped.walls).toEqual(graph.walls)
    expect(scoped.walls[0]).toBe(graph.walls[0])
    expect(scoped.walls[1]).toBe(graph.walls[1])
    expect(scoped.elements.marker?.[0]).toBe(graph.elements.marker?.[0])
    expect(scoped.elements.marker?.[1]).toBe(graph.elements.marker?.[1])
    expect(scoped.nodes[1]).toBe(graph.nodes[1])
  })
})
