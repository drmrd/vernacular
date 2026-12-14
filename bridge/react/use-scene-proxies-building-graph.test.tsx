import { describe, it, expect, afterEach } from 'vitest'
import { cleanup, waitFor, act } from '@testing-library/react'
import {
  BUILTIN_ELEMENT_KINDS,
  addWall,
  createEmptyProject,
  createFloor,
  createWall,
  elementKey,
  elementLabels,
} from '../../core'
import type { SceneGraph, WallSceneNode } from '../../core'
import { sceneGraph } from '../../core/scene/scene-node-test-support'
import { createEditorSession } from '../../session/testing'
import { bareNode, labelsOf, labelsOfSession, positionsOfIds } from './scene-proxies-test-support'

afterEach(cleanup)

const GROUND_ID = 'ground'
const UPPER_ID = 'upper'
const UPPER_ELEVATION_MM = 3000
const WALL_LENGTH_MM = 4000
const GROUND_WALL_IDS = ['w1', 'w2', 'w3', 'w4']
const UPPER_WALL_ID = 'w5'

function wallOn(floorId: string, id: string): WallSceneNode {
  return { ...bareNode<WallSceneNode>('wall', id), floorId }
}

// Four walls on the ground floor and one on the upper floor: the upper wall is the fifth wall
// of the building, though the first wall of its own floor.
const BUILDING: SceneGraph = sceneGraph({
  walls: [...GROUND_WALL_IDS.map((id) => wallOn(GROUND_ID, id)), wallOn(UPPER_ID, UPPER_WALL_ID)],
})

describe('useSceneProxies numbers the proxies in the building graph of the session', () => {
  it('labels a wall of the upper floor with its number in the whole building', async () => {
    const labels = labelsOf(BUILDING, positionsOfIds([`wall:${UPPER_WALL_ID}`]))

    await waitFor(() => expect(labels()).toEqual(new Map([['wall:w5', 'Wall 5']])))
  })

  it('gives a wall the label the plan list shows for the same graph', async () => {
    const key = `wall:${UPPER_WALL_ID}`
    const planLabel = elementLabels(BUILDING, BUILTIN_ELEMENT_KINDS, { assetNames: new Map() }).get(
      key,
    )
    const labels = labelsOf(BUILDING, positionsOfIds([key]))

    await waitFor(() => expect(labels().get(key)).toBe(planLabel))
  })

  it('labels the first wall of the ground floor "Wall 1"', async () => {
    const labels = labelsOf(BUILDING, positionsOfIds(['wall:w1']))

    await waitFor(() => expect(labels()).toEqual(new Map([['wall:w1', 'Wall 1']])))
  })
})

function floorWithWall(floorId: string, elevation: number) {
  const wall = createWall({ x: 0, y: 0 }, { x: WALL_LENGTH_MM, y: 0 }, { id: `wall-of-${floorId}` })
  return createFloor(floorId, { id: floorId, elevation, walls: [wall] })
}

function sessionOfTwoFloors() {
  const project = createEmptyProject({
    name: 'Two floors',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
  project.floors.push(floorWithWall(GROUND_ID, 0), floorWithWall(UPPER_ID, UPPER_ELEVATION_MM))
  return createEditorSession(project)
}

// What the plan list shows for each id; an id the graph does not label gets no entry.
function planLabelsOf(graph: SceneGraph, ids: readonly string[]): ReadonlyMap<string, string> {
  const labels = elementLabels(graph, BUILTIN_ELEMENT_KINDS, { assetNames: new Map() })
  return new Map(ids.flatMap((id) => (labels.has(id) ? [[id, labels.get(id)!] as const] : [])))
}

describe('useSceneProxies follows the scene graph of a real session', () => {
  it('relabels the proxies when a wall is added to the ground floor', async () => {
    const session = sessionOfTwoFloors()
    const added = addWall(GROUND_ID, { x: 0, y: 0 }, { x: 0, y: WALL_LENGTH_MM })
    const addedKey = elementKey({ kind: 'wall', id: added.params.wall.id })
    const ids = [...session.getSceneGraph().walls.map(({ id }) => id), addedKey]
    const labels = labelsOfSession(session, positionsOfIds(ids))

    await waitFor(() => expect(labels()).toEqual(planLabelsOf(session.getSceneGraph(), ids)))
    expect(labels().has(addedKey)).toBe(false)

    act(() => session.dispatch(added))

    await waitFor(() => expect(labels()).toEqual(planLabelsOf(session.getSceneGraph(), ids)))
    expect(labels().get(addedKey)).toMatch(/^Wall \d+$/)
  })
})
