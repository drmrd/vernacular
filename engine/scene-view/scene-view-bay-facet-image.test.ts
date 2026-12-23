import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { deriveSceneGraph, surfaceKey } from '../../core'
import { houseFloor, houseProject, southBay } from '../../core/bay/bay-house-test-support'
import type { SurfaceImage, SurfaceImages } from '../materials/surface-image'
import { sceneOnce } from '../testing'

const FRONT_FACET = 'bay:bay-1:facet:1'
const TILE_SIZE = { width: 600, height: 300 }

function imageOf(texture: THREE.Texture): SurfaceImage {
  return { appearance: { texture, tileSize: TILE_SIZE }, rotationDeg: 0 }
}

/** An image on both faces of one wall, so a test need not know which face is the room side. */
function imagesOnWall(wallId: string, texture: THREE.Texture): SurfaceImages {
  return Object.fromEntries(
    (['left', 'right'] as const).map((side) => [
      surfaceKey({ kind: 'wall-face', wallId, side }),
      imageOf(texture),
    ]),
  )
}

/** Whether a mesh of the wall node draws the texture on some face. */
function wallShows(root: THREE.Object3D, nodeId: string, texture: THREE.Texture): boolean {
  let shown = false
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh) || object.userData.entityId !== nodeId) return
    const materials = Array.isArray(object.material) ? object.material : [object.material]
    shown ||= materials.some((material) => (material as THREE.MeshStandardMaterial).map === texture)
  })
  return shown
}

function sceneWith(images: SurfaceImages): THREE.Object3D {
  const graph = deriveSceneGraph(houseProject(houseFloor([southBay()])))
  return sceneOnce(graph, { paint: {}, images }).root
}

describe('an image painted on a face of a bay facet', () => {
  it('shows on that facet in the 3D view', () => {
    const texture = new THREE.Texture()

    const root = sceneWith(imagesOnWall(FRONT_FACET, texture))

    expect(wallShows(root, `wall:${FRONT_FACET}`, texture)).toBe(true)
  })

  it('shows on no other facet and on no drawn wall', () => {
    const texture = new THREE.Texture()

    const root = sceneWith(imagesOnWall(FRONT_FACET, texture))

    for (const other of ['wall:bay:bay-1:facet:0', 'wall:bay:bay-1:facet:2', 'wall:south']) {
      expect(wallShows(root, other, texture), other).toBe(false)
    }
  })

  it('leaves the image painted on a drawn wall showing, as before', () => {
    const texture = new THREE.Texture()

    const root = sceneWith(imagesOnWall('north', texture))

    expect(wallShows(root, 'wall:north', texture)).toBe(true)
  })
})
