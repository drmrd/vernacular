import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { deriveSceneGraph } from '../../core'
import {
  HOUSE_CEILING_HEIGHT_MM,
  houseWithUpperFloor,
  southBay,
  STOREY_MM,
} from '../../core/bay/bay-house-test-support'
import { pickedNames } from '../scene/pick-names-test-support'
import { SIDE_FACE_INSET_MM } from '../scene/room-side-face-test-support'
import { sceneOnce } from '../testing'

const UPPER_HOST = 'upper-south'
const FLOOR_MM = STOREY_MM
/** The slab of the upper floor reaches down to the wall tops of the ground floor. */
const SLAB_UNDERSIDE_MM = HOUSE_CEILING_HEIGHT_MM
const TOLERANCE_MM = 1
/** Whole millimeters: the base cap of a slab may lie a little over the depth of its sides. */
const PLACES = 0
const START_BELOW_MM = 1000
/** Scene coordinates of the points under the oriel: across the wall, and out from it. */
const UNDER_THE_ORIEL: readonly (readonly [number, number])[] = [
  [4000, 300],
  [4000, 550],
  [3300, 150],
  [4700, 150],
]
const UP = new THREE.Vector3(0, 1, 0)
const DOWN = new THREE.Vector3(0, -1, 0)
const FACET_WALL = 'wall:bay:bay-1:facet:'
const FACETS = [0, 1, 2]
const NORTH = new THREE.Vector3(0, 0, -1)
const SOUTH_OF_THE_HOUSE_Z_MM = 5000
/** Heights in the band between the wall tops of the ground floor and the floor of the upper one. */
const IN_THE_BAND_MM = [SLAB_UNDERSIDE_MM + 1, 2850, FLOOR_MM - 1]
const ABOVE_THE_FLOOR_MM = FLOOR_MM + 1
/** Where a ray from the south meets the closed house, by plan x, with the wall that stands there. */
const SOUTH_SIDE = [
  { side: 'the bay', x: 4000, faceZ: 675, wall: `${FACET_WALL}1` },
  { side: 'the plain wall', x: 1000, faceZ: 75, wall: 'wall:upper-south' },
]
const FACE_PLACES = 3

function sceneWithOriel(): THREE.Object3D {
  const oriel = southBay({ support: 'bracket', hostWallId: UPPER_HOST })
  const graph = deriveSceneGraph(houseWithUpperFloor([oriel]))
  const { root } = sceneOnce(graph)
  root.updateMatrixWorld(true)
  return root
}

function castFrom(root: THREE.Object3D, from: THREE.Vector3, direction: THREE.Vector3) {
  return new THREE.Raycaster(from, direction).intersectObject(root, true)
}

function pointAt([x, z]: readonly [number, number], y: number): THREE.Vector3 {
  return new THREE.Vector3(x, y, z)
}

function firstFromTheSouth(root: THREE.Object3D, x: number, y: number) {
  const from = pointAt([x, SOUTH_OF_THE_HOUSE_Z_MM], y)
  const [hit] = castFrom(root, from, NORTH)
  return {
    z: hit?.point.z,
    pick: pickedNames(new THREE.Raycaster(from, NORTH), root),
    entityId: hit?.object.userData.entityId,
  }
}

describe('an oriel on the upper floor, which stands on brackets and not on the ground', () => {
  it('is closed underneath by the floor slab, which shows a bottom face under the whole bay', () => {
    const root = sceneWithOriel()

    for (const point of UNDER_THE_ORIEL) {
      const [hit] = castFrom(root, pointAt(point, SLAB_UNDERSIDE_MM - START_BELOW_MM), UP)

      expect(hit?.point.y, `at ${point.join(', ')}`).toBeCloseTo(SLAB_UNDERSIDE_MM, PLACES)
      const facing = hit?.face?.normal.clone().transformDirection(hit.object.matrixWorld)
      expect(facing?.y, `at ${point.join(', ')}`).toBeLessThan(0)
    }
  })

  it('starts each facet wall at the floor of the bay and no lower', () => {
    const root = sceneWithOriel()

    for (const index of FACETS) {
      const meshes: THREE.Mesh[] = []
      root.traverse((object) => {
        if (object instanceof THREE.Mesh && object.userData.entityId === `${FACET_WALL}${index}`) {
          meshes.push(object)
        }
      })

      expect(meshes.length, `meshes of facet ${index}`).toBeGreaterThan(0)
      for (const mesh of meshes) {
        expect(new THREE.Box3().setFromObject(mesh).min.y).toBeGreaterThanOrEqual(
          FLOOR_MM - TOLERANCE_MM,
        )
      }
    }
  })

  it('has no wall, post or fill below the floor, so nothing of it reaches the ground', () => {
    const root = sceneWithOriel()
    const underFacets: readonly (readonly [number, number])[] = [
      [3100, 300],
      [4900, 300],
      [4000, 600],
      ...UNDER_THE_ORIEL,
    ]

    for (const point of underFacets) {
      const hits = castFrom(root, pointAt(point, SLAB_UNDERSIDE_MM - TOLERANCE_MM), DOWN)

      expect(
        hits.filter((hit) => hit.point.y > TOLERANCE_MM),
        `below ${point.join(', ')}`,
      ).toEqual([])
    }
  })

  it.each(SOUTH_SIDE)(
    'is closed on the side of $side by the slab, which picks as the wall face above it',
    ({ x, faceZ, wall }) => {
      const root = sceneWithOriel()
      const overTheFloor = firstFromTheSouth(root, x, ABOVE_THE_FLOOR_MM)

      for (const height of IN_THE_BAND_MM) {
        const hit = firstFromTheSouth(root, x, height)

        expect(hit.pick, `at height ${height}`).toEqual(overTheFloor.pick)
        expect(hit.z, `at height ${height}`).toBeCloseTo(faceZ - SIDE_FACE_INSET_MM, FACE_PLACES)
      }
      expect(overTheFloor.pick.surface?.kind).toBe('wall-face')
      expect(overTheFloor.entityId).toBe(wall)
      expect(overTheFloor.z).toBeCloseTo(faceZ, FACE_PLACES)
    },
  )
})
