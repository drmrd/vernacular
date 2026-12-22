import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { deriveSceneGraph } from '../../core'
import {
  houseFloor,
  houseProject,
  houseWalls,
  southBay,
} from '../../core/bay/bay-house-test-support'
import type { Bay } from '../../core/model/bay'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { buildFloorWalls } from './wall-builder'
import { meshesOf, SOLID_MASONRY_BRICK_TOTAL } from './wall-test-support'
import { isOverOpenStretch } from './wall-span'

const HOST = 'wall:south'
const HEAD_MM = 2200

function wallsOf(bay: Bay, constructionProfile?: string): THREE.Mesh[] {
  const walls = houseWalls().map((wall) =>
    constructionProfile === undefined ? wall : { ...wall, constructionProfile },
  )
  const floor = houseFloor([bay], { walls })
  const scene = deriveSceneGraph(houseProject(floor))
  const group = buildFloorWalls({
    walls: scene.walls,
    openings: scene.openings,
    materials: new NeutralMaterialProvider(),
  })
  group.updateMatrixWorld(true)
  return meshesOf(group)
}

const hostMeshes = (meshes: readonly THREE.Mesh[]) =>
  meshes.filter((mesh) => mesh.userData.entityId === HOST)
const bandOf = (meshes: readonly THREE.Mesh[]) => {
  const [band, ...others] = hostMeshes(meshes).filter(isOverOpenStretch)
  expect(others, 'one band over the open stretch').toHaveLength(0)
  if (band === undefined) throw new Error('no band over the open stretch')
  return band
}
type Triangle = [THREE.Vector3, THREE.Vector3, THREE.Vector3]

function worldTriangles(mesh: THREE.Mesh): Triangle[] {
  const position = mesh.geometry.getAttribute('position')
  const index = mesh.geometry.index
  const count = index === null ? position.count : index.count
  const at = (i: number) =>
    new THREE.Vector3()
      .fromBufferAttribute(position, index === null ? i : index.getX(i))
      .applyMatrix4(mesh.matrixWorld)
  const triangles: Triangle[] = []
  for (let i = 0; i + 2 < count; i += 3) triangles.push([at(i), at(i + 1), at(i + 2)])
  return triangles
}

describe('the band of host wall over the open stretch of a bay with a head', () => {
  it('is as thick as the host wall construction profile, flush with both faces of the wall', () => {
    const meshes = wallsOf(southBay({ headHeight: HEAD_MM }), 'solid-masonry-brick')
    const corners = worldTriangles(bandOf(meshes)).flat()
    const zs = corners.map((corner) => corner.z)

    expect(Math.min(...zs)).toBeCloseTo(-SOLID_MASONRY_BRICK_TOTAL / 2, 1)
    expect(Math.max(...zs)).toBeCloseTo(SOLID_MASONRY_BRICK_TOTAL / 2, 1)
  })
})
