import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { deriveSceneGraph, type Point } from '../../core'
import { houseFloor, houseProject, southBay } from '../../core/bay/bay-house-test-support'
import { sampleBowBay } from '../../core/bay/bay-test-support'
import type { Bay } from '../../core/model/bay'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { buildFloorWalls } from './wall-builder'
import { meshesOf } from './wall-test-support'
import { worldAt, worldDirection } from './wall-winding-test-support'

const HOST = 'wall:south'
const HEAD_MM = 2200
/** Heights below the head, and between the head and the top of the 2700 wall. */
const UNDER_THE_HEAD_MM = 1300
const OVER_THE_HEAD_MM = 2400
const ROOM_SIDE_Y_MM = 1000
const SOUTHWARD: Point = { x: 0, y: -1 }
/** Across the open stretch, which runs from 2800 to 5200. */
const ACROSS_THE_STRETCH_MM = [3000, 3800, 4000, 4200, 5000]

function wallsOf(bay: Bay): THREE.Mesh[] {
  const { walls, openings } = deriveSceneGraph(houseProject(houseFloor([bay])))
  const group = buildFloorWalls({ walls, openings, materials: new NeutralMaterialProvider() })
  group.updateMatrixWorld(true)
  return meshesOf(group)
}

/** The id of the first wall that a ray going south from inside the room hits, if any. */
function firstWallSouthOf(meshes: readonly THREE.Mesh[], x: number, height: number) {
  const from = worldAt({ x, y: ROOM_SIDE_Y_MM }, height)
  const [hit] = new THREE.Raycaster(from, worldDirection(SOUTHWARD)).intersectObjects([...meshes])
  return hit?.object.userData.entityId
}

const HEADED: Partial<Bay> = { headHeight: HEAD_MM }

const BAYS: [string, (changes: Partial<Bay>) => Bay][] = [
  ['a canted bay', (changes) => southBay(changes)],
  ['a bow of 3 facets', (changes) => sampleBowBay({ segments: 3, side: 'negative', ...changes })],
  ['a bow of 9 facets', (changes) => sampleBowBay({ segments: 9, side: 'negative', ...changes })],
]

describe.each(BAYS)('the host wall over %s', (_, bayWith) => {
  it('stands from the head height to the top of the wall across the open stretch', () => {
    const meshes = wallsOf(bayWith(HEADED))

    for (const x of ACROSS_THE_STRETCH_MM) {
      expect(firstWallSouthOf(meshes, x, OVER_THE_HEAD_MM), `at ${x}`).toBe(HOST)
    }
  })

  it('leaves the opening under the head height clear of the host wall', () => {
    const meshes = wallsOf(bayWith(HEADED))

    for (const x of ACROSS_THE_STRETCH_MM) {
      expect(firstWallSouthOf(meshes, x, UNDER_THE_HEAD_MM), `at ${x}`).not.toBe(HOST)
    }
  })

  it('stands nowhere over the open stretch when the bay has no head height', () => {
    const meshes = wallsOf(bayWith({}))

    for (const x of ACROSS_THE_STRETCH_MM) {
      expect(firstWallSouthOf(meshes, x, OVER_THE_HEAD_MM), `at ${x}`).not.toBe(HOST)
    }
  })
})
