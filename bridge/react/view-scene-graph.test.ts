import { describe, it, expect } from 'vitest'

import {
  linePath,
  FLOOR_NODE_PREFIX,
  chimneyKind,
  createChimney,
  createEmptyProject,
  createFloor,
  deriveSceneGraph,
  nodesOf,
  type SceneGraph,
  type WallSceneNode,
} from '../../core'
import { emptySceneGraph } from '../../core/scene/scene-graph-test-fixtures'

import { scopeSceneGraph } from '../../core/scene/scene-scope'
import { sceneGraphForBuilding, viewSceneGraph } from './view-scene-graph'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'

// Storey rise in millimetres for the stacked test fixtures: a ground floor at the
// datum, an upper floor one storey above, and a basement one storey below grade.
const STOREY_RISE_MM = 3000

// Builds a one-wall floor at the given elevation so a fixture graph can stack several
// floors. The wall id is suffixed with the floor id to keep node ids unique.
function floorWithWall(floorId: string, elevation: number): SceneGraph {
  return sceneGraph({
    nodes: [{ id: `${FLOOR_NODE_PREFIX}${floorId}`, kind: 'floor', name: floorId, elevation }],
    walls: [
      sceneNode<WallSceneNode>({
        id: `wall:${floorId}`,
        kind: 'wall',
        floorId,
        path: linePath({ x: 0, y: 0 }, { x: 1000, y: 0 }),
        thickness: 100,
      }),
    ],
    rooms: [],
    underlays: [],
    openings: [],
    dimensions: [],
    stairs: [],
    furniture: [],
  })
}

// Concatenates several single-floor fixtures into one multi-floor scene graph.
function stack(...floors: SceneGraph[]): SceneGraph {
  return sceneGraph({
    nodes: floors.flatMap((floor) => floor.nodes),
    walls: floors.flatMap((floor) => floor.walls),
    rooms: floors.flatMap((floor) => floor.rooms),
    underlays: floors.flatMap((floor) => floor.underlays),
    openings: floors.flatMap((floor) => floor.openings),
    dimensions: floors.flatMap((floor) => floor.dimensions),
    stairs: floors.flatMap((floor) => floor.stairs),
    furniture: floors.flatMap((floor) => floor.furniture),
  })
}

describe('sceneGraphForBuilding', () => {
  it('keeps every floor and its walls so the whole building renders as one model', () => {
    const graph = stack(floorWithWall('ground', 0), floorWithWall('upper', STOREY_RISE_MM))

    const building = sceneGraphForBuilding(graph, { includeUnderground: true })

    expect(building.nodes.map((node) => node.id)).toEqual([
      `${FLOOR_NODE_PREFIX}ground`,
      `${FLOOR_NODE_PREFIX}upper`,
    ])
    expect(building.walls.map((wall) => wall.floorId)).toEqual(['ground', 'upper'])
  })

  it('drops below-grade floors and their walls when underground levels are excluded', () => {
    const graph = stack(
      floorWithWall('basement', -STOREY_RISE_MM),
      floorWithWall('ground', 0),
      floorWithWall('upper', STOREY_RISE_MM),
    )

    const building = sceneGraphForBuilding(graph, { includeUnderground: false })

    expect(building.nodes.map((node) => node.id)).toEqual([
      `${FLOOR_NODE_PREFIX}ground`,
      `${FLOOR_NODE_PREFIX}upper`,
    ])
    expect(building.walls.map((wall) => wall.floorId)).toEqual(['ground', 'upper'])
  })

  it('hides only floors below the model grade datum', () => {
    const graph: SceneGraph = {
      ...emptySceneGraph(),
      gradeElevation: -600,
      nodes: [
        { id: 'floor:above', kind: 'floor', name: 'Raised', elevation: -400 },
        { id: 'floor:below', kind: 'floor', name: 'Cellar', elevation: -800 },
      ],
    }

    const projected = sceneGraphForBuilding(graph, { includeUnderground: false })

    expect(projected.nodes.map((node) => node.id)).toEqual(['floor:above'])
  })

  it('forwards the grade elevation onto the projected building graph', () => {
    const graph: SceneGraph = { ...emptySceneGraph(), gradeElevation: -600 }

    expect(sceneGraphForBuilding(graph, { includeUnderground: false }).gradeElevation).toBe(-600)
  })
})

describe('sceneGraphForBuilding with a chimney stack', () => {
  // A stack rises from the basement, which the underground toggle hides, through the floors above.
  function houseWithStack(): SceneGraph {
    const project = createEmptyProject({
      name: 'House',
      units: 'metric',
      period: 'victorian',
      appVersion: '0.1.0',
    })
    project.floors = [
      createFloor('Basement', { id: 'basement', elevation: -STOREY_RISE_MM }),
      createFloor('Ground', { id: 'ground', elevation: 0 }),
      createFloor('Upper', { id: 'upper', elevation: STOREY_RISE_MM }),
    ]
    project.chimneys = [
      createChimney({ id: 'stack', position: { x: 1000, y: 1000 }, baseFloorId: 'basement' }),
    ]
    return deriveSceneGraph(project)
  }

  it('keeps the chimney nodes of the floors it shows', () => {
    const building = sceneGraphForBuilding(houseWithStack(), { includeUnderground: false })

    const floors = nodesOf(building, chimneyKind).map((node) => node.floorId)
    expect(floors).toContain('ground')
    expect(floors).toContain('upper')
  })

  it('drops the chimney node and the plan geometry of a floor the underground toggle hides', () => {
    const building = sceneGraphForBuilding(houseWithStack(), { includeUnderground: false })

    expect(nodesOf(building, chimneyKind).map((node) => node.floorId)).not.toContain('basement')
    expect(building.planGeometry?.map((geometry) => geometry.floorId)).toEqual(['ground', 'upper'])
  })

  it('keeps the chimney nodes and the plan geometry of every floor when underground levels show', () => {
    const graph = houseWithStack()

    const building = sceneGraphForBuilding(graph, { includeUnderground: true })

    expect(nodesOf(building, chimneyKind)).toEqual(nodesOf(graph, chimneyKind))
    expect(building.planGeometry).toEqual(graph.planGeometry)
  })

  it('is the scene graph scoped to the floors at or above the grade datum', () => {
    const graph = houseWithStack()
    const shown = new Set(['ground', 'upper'])

    expect(sceneGraphForBuilding(graph, { includeUnderground: false })).toEqual(
      scopeSceneGraph(graph, (floorId) => shown.has(floorId)),
    )
  })
})

describe('viewSceneGraph', () => {
  const graph = stack(
    floorWithWall('basement', -STOREY_RISE_MM),
    floorWithWall('ground', 0),
    floorWithWall('upper', STOREY_RISE_MM),
  )

  it('narrows to the active floor in floor scope', () => {
    const view = viewSceneGraph({
      rawGraph: graph,
      scope: 'floor',
      activeFloorId: 'ground',
      includeUnderground: true,
      cameraMode: 'orbit',
    })

    expect(view.nodes.map((node) => node.id)).toEqual([`${FLOOR_NODE_PREFIX}ground`])
    expect(view.walls.map((wall) => wall.floorId)).toEqual(['ground'])
  })

  it('aggregates every floor in building scope, honoring the underground flag', () => {
    const view = viewSceneGraph({
      rawGraph: graph,
      scope: 'building',
      activeFloorId: 'ground',
      includeUnderground: false,
      cameraMode: 'orbit',
    })

    expect(view.walls.map((wall) => wall.floorId)).toEqual(['ground', 'upper'])
  })

  it('names the active floor as the framed floor in floor scope', () => {
    const view = viewSceneGraph({
      rawGraph: graph,
      scope: 'floor',
      activeFloorId: 'ground',
      includeUnderground: true,
      cameraMode: 'orbit',
    })

    expect(view.framedFloorId).toBe('ground')
  })

  it('names no framed floor in floor scope with no active floor', () => {
    const view = viewSceneGraph({
      rawGraph: graph,
      scope: 'floor',
      activeFloorId: null,
      includeUnderground: true,
      cameraMode: 'orbit',
    })

    expect(view.framedFloorId).toBeNull()
  })

  it('names no framed floor in building scope', () => {
    const view = viewSceneGraph({
      rawGraph: graph,
      scope: 'building',
      activeFloorId: 'ground',
      includeUnderground: true,
      cameraMode: 'orbit',
    })

    expect(view.framedFloorId).toBeUndefined()
  })
})

describe('viewSceneGraph during a walk', () => {
  const stacked = stack(
    floorWithWall('subbasement', -2 * STOREY_RISE_MM),
    floorWithWall('basement', -STOREY_RISE_MM),
    floorWithWall('ground', 0),
    floorWithWall('upper', STOREY_RISE_MM),
  )

  function buildingView(cameraMode: 'orbit' | 'walk', activeFloorId: string | null) {
    return viewSceneGraph({
      rawGraph: stacked,
      scope: 'building',
      activeFloorId,
      includeUnderground: false,
      cameraMode,
    })
  }

  it('keeps the active floor that the underground setting hides, and only that floor', () => {
    const view = buildingView('walk', 'basement')

    expect(view.walls.map((wall) => wall.floorId)).toEqual(['basement', 'ground', 'upper'])
    const nodeIds = view.nodes.map((node) => node.id)
    expect(nodeIds).toContain(`${FLOOR_NODE_PREFIX}basement`)
    expect(nodeIds).not.toContain(`${FLOOR_NODE_PREFIX}subbasement`)
  })

  it('names no framed floor in building scope during a walk', () => {
    const view = buildingView('walk', 'basement')

    expect(view.framedFloorId).toBeUndefined()
  })

  it.each([
    ['an orbit camera drops the hidden active floor', 'orbit', 'basement'],
    ['a shown active floor adds nothing', 'walk', 'ground'],
    ['no active floor adds nothing', 'walk', null],
  ] as const)('%s', (_label, cameraMode, activeFloorId) => {
    const view = buildingView(cameraMode, activeFloorId)

    expect(view.walls.map((wall) => wall.floorId)).toEqual(['ground', 'upper'])
  })
})
