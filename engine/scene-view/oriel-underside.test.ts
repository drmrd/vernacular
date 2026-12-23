import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { deriveSceneGraph } from '../../core'
import { houseWithUpperFloor, southBay, STOREY_MM } from '../../core/bay/bay-house-test-support'
import { sceneOnce } from '../testing'

const UPPER_HOST = 'upper-south'
const SLAB_THICKNESS_MM = 250
const FLOOR_MM = STOREY_MM
const SLAB_UNDERSIDE_MM = FLOOR_MM - SLAB_THICKNESS_MM
const TOLERANCE_MM = 1
const PLACES = 1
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
})
