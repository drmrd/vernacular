import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import type { Point } from '../../core'
import {
  SAMPLE_BAY_INNER_CORNERS,
  SAMPLE_BAY_OUTER_CORNERS,
} from '../../core/bay/bay-house-test-support'
import { bayHouseWallNodes, frontWindowNode } from '../../core/bay/bay-scene-nodes-test-support'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { readPositions } from '../testing'
import { buildFloorWalls } from './wall-builder'
import { drawnRolesOf, meshesOf } from './wall-test-support'
import { worldAt, worldDirection } from './wall-winding-test-support'

const SOUTH = 'wall:south'
const FRONT = 'wall:bay:bay-1:facet:1'
/** Heights through the window in the front, which runs from 600 to 2100, and above it. */
const THROUGH_THE_WINDOW_MM = 1300
const OVER_THE_WINDOW_MM = 2400
const ROOM_SIDE_Y_MM = 1000
const SOUTHWARD: Point = { x: 0, y: -1 }

function bayWalls(): THREE.Mesh[] {
  const group = buildFloorWalls({
    walls: bayHouseWallNodes(),
    openings: [frontWindowNode()],
    materials: new NeutralMaterialProvider(),
  })
  group.updateMatrixWorld(true)
  return meshesOf(group)
}

function meshesNamed(meshes: readonly THREE.Mesh[], entityId: string): THREE.Mesh[] {
  return meshes.filter((mesh) => mesh.userData.entityId === entityId)
}

/** The ids of the walls that a ray hits going south from inside the room at this x and height. */
function wallsSouthOf(meshes: readonly THREE.Mesh[], x: number, height: number): string[] {
  const from = worldAt({ x, y: ROOM_SIDE_Y_MM }, height)
  const hits = new THREE.Raycaster(from, worldDirection(SOUTHWARD)).intersectObjects([...meshes])
  return [...new Set(hits.map(({ object }) => String(object.userData.entityId)))]
}

/** How many vertices of the meshes stand at the corner on the floor, 0 for a corner they miss. */
function verticesAt(meshes: readonly THREE.Mesh[], corner: Point): number {
  const foot = worldAt(corner, 0)
  return meshes
    .flatMap((mesh) => readPositions(mesh.geometry))
    .filter(({ x, y, z }) => foot.distanceTo(new THREE.Vector3(x, y, z)) < 0.01).length
}

describe('the walls of a floor with a bay', () => {
  it('have no wall across the open stretch, only the front of the bay behind it', () => {
    const meshes = bayWalls()

    expect(wallsSouthOf(meshes, 3500, THROUGH_THE_WINDOW_MM)).toEqual([FRONT])
    expect(wallsSouthOf(meshes, 4000, OVER_THE_WINDOW_MM)).toEqual([FRONT])
    expect(wallsSouthOf(meshes, 4000, THROUGH_THE_WINDOW_MM)).toEqual([])
  })

  it('keep the wall on both sides of the bay under its own id', () => {
    const meshes = bayWalls()

    expect(meshesNamed(meshes, SOUTH)).toHaveLength(2)
    for (const x of [1000, 2700, 5300, 7000]) {
      expect(wallsSouthOf(meshes, x, THROUGH_THE_WINDOW_MM), `at ${x}`).toEqual([SOUTH])
    }
  })

  it('cut the window of a facet out of its wall', () => {
    const [front] = meshesNamed(bayWalls(), FRONT)

    expect(front && drawnRolesOf(front).has('reveal')).toBe(true)
  })

  it.each([
    ['west', 0, 'wall:bay:bay-1:facet:0'],
    ['east', 3, 'wall:bay:bay-1:facet:2'],
  ])('miter the %s side of the bay into the wall', (_, corner, facetId) => {
    const meshes = bayWalls()

    for (const id of [SOUTH, facetId]) {
      const pieces = meshesNamed(meshes, id)
      expect(verticesAt(pieces, SAMPLE_BAY_INNER_CORNERS[corner]!), `${id} inside`).not.toBe(0)
      expect(verticesAt(pieces, SAMPLE_BAY_OUTER_CORNERS[corner]!), `${id} outside`).not.toBe(0)
    }
  })

  it('have no fill where the bay meets its wall, because two walls meet there', () => {
    expect(bayWalls().filter((mesh) => mesh.userData.entityId === undefined)).toEqual([])
  })
})
