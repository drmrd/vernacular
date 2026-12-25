import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { deriveSceneGraph, surfaceKey } from '../../core'
import { houseFloor, houseProject, southBay } from '../../core/bay/bay-house-test-support'
import type { SurfaceImage, SurfaceImages } from '../materials/surface-image'
import { drawnAt } from '../scene/room-band-wall-face-test-support'
import { sceneOnce } from '../testing'
import { withPaintEntries } from './scene-view-test-support'

const FRONT_FACET = 'bay:bay-1:facet:1'
const TILE_SIZE = { width: 600, height: 300 }

// The front facet runs from (3400, -600) to (4600, -600), and this looks at it from outdoors.
const ONTO_THE_FRONT_FACET = { from: { x: 4000, y: -2000 }, to: { x: 4000, y: -600 } }
// The window of the facet starts higher than this.
const BELOW_THE_SILL_MM = 200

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
  return sceneOnce(graph, withPaintEntries(images)).root
}

describe('an image painted on a face of a bay facet', () => {
  it('shows on that facet in the 3D view', () => {
    const texture = new THREE.Texture()

    const root = sceneWith(imagesOnWall(FRONT_FACET, texture))

    expect(wallShows(root, `wall:${FRONT_FACET}`, texture)).toBe(true)
    root.updateMatrixWorld(true)
    expect(drawnAt(root, ONTO_THE_FRONT_FACET, BELOW_THE_SILL_MM).material.map).toBe(texture)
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
