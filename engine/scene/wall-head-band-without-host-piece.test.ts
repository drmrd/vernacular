import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { deriveSceneGraph, type WallSceneNode } from '../../core'
import {
  houseFloor,
  houseProject,
  houseWalls,
  southBay,
} from '../../core/bay/bay-house-test-support'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { addHeadBands } from './wall-head-band'
import { SOLID_MASONRY_BRICK_TOTAL } from './wall-test-support'

const HEAD_MM = 2200
const WALL_TOP_MM = 2700
const TOLERANCE_MM = 0.1

/** The south wall of the invented house, on a brick profile, with a headed bay in it. */
function southWallWithHeadedBay(): WallSceneNode {
  const walls = houseWalls().map((wall) => ({
    ...wall,
    constructionProfile: 'solid-masonry-brick',
  }))
  const scene = deriveSceneGraph(
    houseProject(houseFloor([southBay({ headHeight: HEAD_MM })], { walls })),
  )
  const south = scene.walls.find((wall) => wall.id === 'wall:south')
  if (south === undefined) throw new Error('no south wall in the scene')
  return south
}

function vertexPositions(mesh: THREE.Mesh): THREE.Vector3[] {
  mesh.updateMatrixWorld(true)
  const position = mesh.geometry.getAttribute('position')
  return Array.from({ length: position.count }, (_, i) =>
    new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld),
  )
}

const near = (value: number, target: number) => Math.abs(value - target) < TOLERANCE_MM

describe('the band of host wall over a bay when no host piece ends at its stretch', () => {
  const wall = southWallWithHeadedBay()
  const [stretch] = wall.openStretches ?? []
  const group = new THREE.Group()
  addHeadBands(group, {
    graph: { vertices: [], edges: [] },
    footprints: [],
    walls: [wall],
    materials: new NeutralMaterialProvider(),
  })
  const [band] = group.children.filter((child): child is THREE.Mesh => child instanceof THREE.Mesh)

  it('builds one band over the open stretch', () => {
    expect(stretch, 'an open stretch with a head').toBeDefined()
    expect(group.children).toHaveLength(1)
    expect(band).toBeDefined()
  })

  it('ends square at the ends of the stretch, at the construction-profile thickness', () => {
    if (band === undefined || stretch === undefined) throw new Error('no band')
    const half = SOLID_MASONRY_BRICK_TOTAL / 2
    for (const point of vertexPositions(band)) {
      expect(near(point.x, stretch.from) || near(point.x, stretch.to), `x ${point.x}`).toBe(true)
      expect(near(Math.abs(point.z), half), `z ${point.z}`).toBe(true)
      expect(near(point.y, HEAD_MM) || near(point.y, WALL_TOP_MM), `y ${point.y}`).toBe(true)
    }
  })
})
