import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { linePath } from '../../core'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { buildFloorWalls } from './wall-builder'
import { horizontalWall, meshesOf } from './wall-test-support'

const THICK = 610
const THIN = 114
const EAST_MM = 2000
const NORTH_MM = 3000

/** A thick wall that runs east and a thin one that runs north from its end. */
const walls = [
  horizontalWall({
    id: 'wall:thick',
    path: linePath({ x: 0, y: 0 }, { x: EAST_MM, y: 0 }),
    thickness: THICK,
  }),
  horizontalWall({
    id: 'wall:thin',
    path: linePath({ x: EAST_MM, y: 0 }, { x: EAST_MM, y: NORTH_MM }),
    thickness: THIN,
  }),
]

function boundsOf(meshes: readonly THREE.Mesh[], wallId: string): THREE.Box3 {
  return meshes
    .filter((mesh) => mesh.userData.entityId === wallId)
    .reduce((bounds, mesh) => bounds.expandByObject(mesh), new THREE.Box3())
}

describe('a thick and a thin wall at a corner in the 3D view', () => {
  it.each(['wall:thick', 'wall:thin'])('runs %s out to the outer corner in both axes', (wallId) => {
    const materials = new NeutralMaterialProvider()

    const meshes = meshesOf(buildFloorWalls({ walls, openings: [], materials }))

    const bounds = boundsOf(meshes, wallId)
    expect(bounds.max.x).toBeCloseTo(EAST_MM + THIN / 2, 3)
    // Plan south is world +z.
    expect(bounds.max.z).toBeCloseTo(THICK / 2, 3)
  })
})
