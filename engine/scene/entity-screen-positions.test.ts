import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { entityScreenPositions } from './entity-screen-positions'
import { linePath, type SceneGraph, type WallSceneNode } from '../../core'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'
import { sceneOnce } from '../testing'

const SIZE = 320

const graph: SceneGraph = sceneGraph({
  nodes: [{ id: 'floor:g', kind: 'floor', name: 'G', elevation: 0 }],
  walls: [
    sceneNode<WallSceneNode>({
      id: 'wall:w1',
      kind: 'wall',
      floorId: 'g',
      path: linePath({ x: 0, y: 0 }, { x: 2000, y: 0 }),
      thickness: 120,
      height: 2400,
    }),
  ],
  rooms: [],
  underlays: [],
  openings: [],
  dimensions: [],
  stairs: [],
  furniture: [],
})

function aimedCamera(target: THREE.Vector3): THREE.PerspectiveCamera {
  const camera = new THREE.PerspectiveCamera(50, 1, 1, 100000)
  camera.position.set(1000, 1200, 4000)
  camera.lookAt(target)
  camera.updateMatrixWorld(true)
  camera.updateProjectionMatrix()
  return camera
}

function meshOf(id: string, geometry: THREE.BufferGeometry): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry)
  mesh.userData.entityId = id
  return mesh
}

/** What a wall wholly under its cut is built as. */
function meshWithoutVertices(id: string): THREE.Mesh {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([], 3))
  return meshOf(id, geometry)
}

/** A cube away from the world origin and from the middle of the view. */
function drawnMesh(id: string): THREE.Mesh {
  return meshOf(id, new THREE.BoxGeometry(200, 200, 200).translate(1500, 1400, 0))
}

function positionsOf(...meshes: THREE.Mesh[]) {
  const root = new THREE.Group().add(...meshes)
  root.updateMatrixWorld(true)
  const camera = aimedCamera(new THREE.Vector3(1000, 1200, 0))
  return entityScreenPositions(root, camera, { width: SIZE, height: SIZE })
}

describe('entityScreenPositions', () => {
  it('projects an entity centre to roughly the middle when the camera faces it', () => {
    const root = sceneOnce(graph).root
    root.updateMatrixWorld(true)
    const camera = aimedCamera(new THREE.Vector3(1000, 1200, 0))

    const positions = entityScreenPositions(root, camera, { width: SIZE, height: SIZE })

    const wall = positions.find((position) => position.id === 'wall:w1')
    expect(wall).toBeDefined()
    expect(Math.abs((wall?.x ?? 0) - SIZE / 2)).toBeLessThan(SIZE / 4)
    expect(Math.abs((wall?.y ?? 0) - SIZE / 2)).toBeLessThan(SIZE / 4)
  })

  it('omits an entity behind the camera', () => {
    const root = sceneOnce(graph).root
    root.updateMatrixWorld(true)
    const camera = aimedCamera(new THREE.Vector3(1000, 1200, 8000)) // looking away from the wall

    const positions = entityScreenPositions(root, camera, { width: SIZE, height: SIZE })

    expect(positions.find((position) => position.id === 'wall:w1')).toBeUndefined()
  })

  it('omits an entity whose only mesh has no vertices', () => {
    expect(positionsOf(meshWithoutVertices('wall:w1'))).toEqual([])
  })

  it('places an entity with an empty mesh and a drawn one at the center of the drawn one', () => {
    const drawnAlone = positionsOf(drawnMesh('wall:w1'))

    const positions = positionsOf(meshWithoutVertices('wall:w1'), drawnMesh('wall:w1'))

    expect(drawnAlone).toHaveLength(1)
    expect(positions).toEqual(drawnAlone)
  })
})
