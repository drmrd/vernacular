import { describe, it, expect, afterEach } from 'vitest'
import { cleanup, waitFor, act } from '@testing-library/react'
import { createEmptyProject, createFloor, createWall, removeElements } from '../../core'
import type { Wall } from '../../core'
import { entityScreenPositions } from '../../engine'
import { Mesh, PerspectiveCamera, sceneOnce } from '../../engine/testing'
import { createEditorSession } from '../../session/testing'
import { HOUSE, labelsOf, positionsOfIds, proxiesOfSession } from './scene-proxies-test-support'

afterEach(cleanup)

const FLOOR_ID = 'ground'
const JUNCTION_X_MM = 1000
const BRANCH_LENGTH_MM = 1000
const VIEWPORT = { width: 320, height: 320 }
const CAMERA_FIELD_OF_VIEW = 50
const CAMERA_HEIGHT_MM = 5000
const CAMERA_DISTANCE_MM = 3000
const CAMERA_FAR_MM = 100000

describe('useSceneProxies gives a proxy only to a position that has a label', () => {
  it('gives no proxy to the node id of a floor beside the proxy of a wall', async () => {
    const labels = labelsOf(HOUSE, positionsOfIds(['floor:demo', 'wall:w1']))

    await waitFor(() => expect(labels()).toEqual(new Map([['wall:w1', 'Wall 1']])))
  })
})

function wallAt(id: string, start: { x: number; y: number }, end: { x: number; y: number }): Wall {
  return createWall(start, end, { id })
}

function sessionOfWalls(walls: readonly Wall[]) {
  const project = createEmptyProject({
    name: 'Walls',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
  project.floors.push(createFloor(FLOOR_ID, { id: FLOOR_ID, elevation: 0, walls: [...walls] }))
  return createEditorSession(project)
}

const TEE_WALLS: readonly Wall[] = [
  wallAt('left', { x: 0, y: 0 }, { x: JUNCTION_X_MM, y: 0 }),
  wallAt('right', { x: JUNCTION_X_MM, y: 0 }, { x: 2 * JUNCTION_X_MM, y: 0 }),
  wallAt('branch', { x: JUNCTION_X_MM, y: 0 }, { x: JUNCTION_X_MM, y: BRANCH_LENGTH_MM }),
]

// The scene a session draws for three walls that meet at a T-junction, and the positions the
// engine reports for it from a camera that looks down on the junction.
function teeJunctionScene() {
  const { root } = sceneOnce(sessionOfWalls(TEE_WALLS).getSceneGraph())
  const camera = new PerspectiveCamera(CAMERA_FIELD_OF_VIEW, 1, 1, CAMERA_FAR_MM)
  camera.position.set(JUNCTION_X_MM, CAMERA_HEIGHT_MM, CAMERA_DISTANCE_MM)
  camera.lookAt(JUNCTION_X_MM, 0, -BRANCH_LENGTH_MM / 2)
  camera.updateMatrixWorld(true)
  camera.updateProjectionMatrix()
  let fillMeshes = 0
  root.traverse((object) => {
    if (object instanceof Mesh && object.userData.junctionKey !== undefined) fillMeshes += 1
  })
  return { fillMeshes, positions: entityScreenPositions(root, camera, VIEWPORT) }
}

describe('useSceneProxies for the positions the engine reports for a T-junction', () => {
  it('gives the junction fill no proxy, only the walls', async () => {
    const { fillMeshes, positions } = teeJunctionScene()
    expect(fillMeshes).toBe(1)
    expect(positions.some(({ id }) => id.startsWith('floor:'))).toBe(true)
    const proxies = proxiesOfSession(sessionOfWalls(TEE_WALLS), positions)

    await waitFor(() => expect(proxies().length).toBeGreaterThan(0))

    expect(proxies().filter(({ id }) => id.startsWith('floor:'))).toEqual([])
    expect(proxies().every(({ label }) => /^Wall \d+$/.test(label))).toBe(true)
  })
})

describe('useSceneProxies after an element leaves the document', () => {
  it('gives no proxy to the position of a wall that was removed', async () => {
    const session = sessionOfWalls(TEE_WALLS)
    const proxies = proxiesOfSession(session, positionsOfIds(['wall:left', 'wall:right']))
    const idsOf = () => proxies().map(({ id }) => id)
    await waitFor(() => expect(idsOf()).toEqual(['wall:left', 'wall:right']))

    act(() => session.dispatch(removeElements([{ kind: 'wall', id: 'right' }])))

    await waitFor(() => expect(idsOf()).toEqual(['wall:left']))
  })
})
