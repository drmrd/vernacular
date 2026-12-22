import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { deriveSceneGraph, type Point } from '../../core'
import { houseFloor, houseProject, southBay } from '../../core/bay/bay-house-test-support'
import { sampleBay } from '../../core/bay/bay-test-support'
import { createFloor, createWall } from '../../core/model/factories'
import { sceneOnce } from '../testing'
import { updateNearWallTransparency } from './near-wall-transparency'
import { enrollNearWallTargets } from './near-wall-transparency-enrollment'
import { isFaded, piecesOf } from './near-wall-transparency-test-support'

const FACETS = ['wall:bay:bay-1:facet:0', 'wall:bay:bay-1:facet:1', 'wall:bay:bay-1:facet:2']
/** In world space plan y maps to -z, so the south of the house is positive z. */
const SOUTH_OF_THE_HOUSE = { x: 4000, z: 9000 }
const NORTH_OF_THE_HOUSE = { x: 4000, z: -9000 }

function fadedHouseWithBay(camera: { x: number; z: number }) {
  const graph = deriveSceneGraph(houseProject(houseFloor([southBay()])))
  const root = sceneOnce(graph).root
  updateNearWallTransparency(enrollNearWallTargets(root, graph), camera)
  return root
}

describe('the near-wall fade of the facets of a bay', () => {
  it('fades every facet for a camera outside the bay, with the walls on that side', () => {
    const root = fadedHouseWithBay(SOUTH_OF_THE_HOUSE)

    for (const id of [...FACETS, 'wall:south']) {
      expect(
        piecesOf(root, id).every((piece) => piece.faded),
        id,
      ).toBe(true)
    }
    expect(piecesOf(root, 'wall:north').some((piece) => piece.faded)).toBe(false)
  })

  it('fades no facet for a camera on the far side of the house', () => {
    const root = fadedHouseWithBay(NORTH_OF_THE_HOUSE)

    for (const id of FACETS) {
      expect(
        piecesOf(root, id).some((piece) => piece.faded),
        id,
      ).toBe(false)
    }
  })
})

const SHARED = 'wall:shared'
const HEAD_MM = 2200
/** South of the house: it fades the run of the shared wall that faces south, not the one that faces north. */
const SOUTH_OF_BOTH_ROOMS = { x: 7000, z: 8000 }

const wallOf = (id: string, start: Point, end: Point) =>
  createWall(start, end, { id, thickness: 150 })

/**
 * Two rooms share the wall `shared`: the first lies south of its first 4000 mm, the second north of
 * the rest. The first run of the wall therefore faces north and the run beside the second room faces
 * south. A headed bay stands on the second run, 5800 to 8200 mm along the wall, and faces south.
 */
function sharedWallWithBayOnSecondRun() {
  const walls = [
    wallOf('first-south', { x: 0, y: 0 }, { x: 4000, y: 0 }),
    wallOf('first-east', { x: 4000, y: 0 }, { x: 4000, y: 3000 }),
    wallOf('shared', { x: 0, y: 3000 }, { x: 10000, y: 3000 }),
    wallOf('first-west', { x: 0, y: 3000 }, { x: 0, y: 0 }),
    wallOf('second-east', { x: 10000, y: 3000 }, { x: 10000, y: 6000 }),
    wallOf('second-north', { x: 10000, y: 6000 }, { x: 4000, y: 6000 }),
    wallOf('second-west', { x: 4000, y: 6000 }, { x: 4000, y: 3000 }),
  ]
  const bay = sampleBay({
    hostWallId: 'shared',
    position: 7000,
    side: 'negative',
    headHeight: HEAD_MM,
  })
  const floor = createFloor('Ground', { id: 'ground', walls, defaultCeilingHeight: 2700 })
  return deriveSceneGraph(houseProject({ ...floor, bays: [bay] }))
}

/** The meshes of the shared wall that stand wholly above the head of the bay. */
function headBandsOf(root: THREE.Object3D): THREE.Mesh[] {
  const bands: THREE.Mesh[] = []
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh) || object.userData.entityId !== SHARED) return
    if (new THREE.Box3().setFromObject(object).min.y >= HEAD_MM) bands.push(object)
  })
  return bands
}

describe('the near-wall fade of the host wall over a bay', () => {
  it('fades the band over a bay with the wall beside it, not with the first run of the wall', () => {
    const graph = sharedWallWithBayOnSecondRun()
    const root = sceneOnce(graph).root
    updateNearWallTransparency(enrollNearWallTargets(root, graph), SOUTH_OF_BOTH_ROOMS)

    const bands = headBandsOf(root)
    expect(piecesOf(root, SHARED).some((piece) => piece.span?.fromMm === 4000 && piece.faded)).toBe(
      true,
    )
    expect(bands).toHaveLength(1)
    expect(isFaded(bands[0] as THREE.Mesh)).toBe(true)
  })
})
