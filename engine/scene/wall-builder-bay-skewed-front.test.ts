import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { deriveSceneGraph, type Point } from '../../core'
import { houseFloor, houseProject } from '../../core/bay/bay-house-test-support'
import { SKEWED_BOX } from '../../core/bay/bay-two-depths-face-test-support'
import type { Bay } from '../../core/model/bay'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { buildFloorWalls } from './wall-builder'
import { meshesOf } from './wall-test-support'
import { worldAt, worldDirection } from './wall-winding-test-support'

const HOST = 'wall:south'
const FRONT = 'wall:bay:bay-1:facet:1'
const HEAD_MM = 2200
/** Through the windows of the bay, and above the window heads and the head of the bay. */
const UNDER_THE_HEAD_MM = 1300
const OVER_THE_HEAD_MM = 2400
const ROOM_SIDE_Y_MM = 1000
const SOUTHWARD: Point = { x: 0, y: -1 }

function wallsOf(bay: Bay): THREE.Mesh[] {
  const { walls, openings } = deriveSceneGraph(houseProject(houseFloor([bay])))
  const group = buildFloorWalls({ walls, openings, materials: new NeutralMaterialProvider() })
  group.updateMatrixWorld(true)
  return meshesOf(group)
}

/** The first hit of a ray going south from inside the room at this x and height, if any. */
function firstHitSouthOf(meshes: readonly THREE.Mesh[], x: number, height: number) {
  const from = worldAt({ x, y: ROOM_SIDE_Y_MM }, height)
  const [hit] = new THREE.Raycaster(from, worldDirection(SOUTHWARD)).intersectObjects([...meshes])
  return { wall: hit?.object.userData.entityId, distance: hit?.distance ?? Number.NaN }
}

describe('the walls of a skewed box bay', () => {
  it('stand the front on a slant, farther from the room toward its deeper side', () => {
    const meshes = wallsOf(SKEWED_BOX.bay)

    const nearer = firstHitSouthOf(meshes, 3200, OVER_THE_HEAD_MM)
    const farther = firstHitSouthOf(meshes, 4800, OVER_THE_HEAD_MM)

    expect([nearer.wall, farther.wall]).toEqual([FRONT, FRONT])
    // The front runs 25 mm deeper over its 1800 mm, and the rays stand 1600 mm apart.
    expect(farther.distance - nearer.distance).toBeCloseTo((1600 * 25) / 1800, 1)
  })
})

describe('the walls of a skewed box bay with a head height', () => {
  const headed = { ...SKEWED_BOX.bay, headHeight: HEAD_MM }

  it('meet a ray above the head at the host wall', () => {
    const meshes = wallsOf(headed)

    for (const x of [3200, 4000, 4800]) {
      expect(firstHitSouthOf(meshes, x, OVER_THE_HEAD_MM).wall, `at ${x}`).toBe(HOST)
    }
  })

  it('let a ray under the head through to the front of the bay', () => {
    const meshes = wallsOf(headed)

    for (const x of [3200, 4800]) {
      expect(firstHitSouthOf(meshes, x, UNDER_THE_HEAD_MM).wall, `at ${x}`).toBe(FRONT)
    }
  })
})
