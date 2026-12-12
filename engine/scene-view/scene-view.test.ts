import * as THREE from 'three'
import { describe, expect, it, vi } from 'vitest'

import { surfaceKey } from '../../core'
import type { TextureAppearance } from '../loaders/image-texture-loader'
import type { SurfaceImages } from '../materials/surface-image'
import { markCacheHeld } from '../scene/dispose-object'
import { groundPlaneDrawsWith, isGroundPlane } from '../scene/ground-plane'
import { pickSceneAt } from '../scene/pick-scene'
import { horizontalWall } from '../scene/wall-test-support'
import { worldAt } from '../scene/wall-winding-test-support'
import { BUILTIN_ELEMENT_BUILDERS } from './builtin-builders'
import type { KindBuild } from './element-builder'
import {
  GROUND_FLOOR_ID,
  UPPER_ELEVATION_MM,
  UPPER_FLOOR_ID,
  builtObjectFor,
  builtObjects,
  chairOn,
  floorGroups,
  floorNode,
  graphOf,
  inputOf,
  markerBuilder,
  markerNode,
  onlyGroundPlane,
  viewWith,
} from './scene-view-test-support'
import { createSceneView } from './scene-view'

const TILE_MM = 2000
const CAMERA_FAR = 20000
const CAMERA_HEIGHT_MM = 1200
const CAMERA_BACK_MM = 3000
const AIM_X_MM = 2000

const groundFloor = () => floorNode(GROUND_FLOOR_ID, 0)
const upperFloor = () => floorNode(UPPER_FLOOR_ID, UPPER_ELEVATION_MM)
const wallGraph = () =>
  graphOf([groundFloor()], { walls: [horizontalWall({ floorId: GROUND_FLOOR_ID })] })

function heldAppearance(): TextureAppearance {
  const texture = new THREE.Texture()
  markCacheHeld(texture)
  return { texture, tileSize: { width: TILE_MM, height: TILE_MM } }
}

function imagesOnWall(rawWallId: string, texture: THREE.Texture): SurfaceImages {
  const image = {
    appearance: { texture, tileSize: { width: TILE_MM, height: TILE_MM } },
    rotationDeg: 0,
  }
  return {
    [surfaceKey({ kind: 'wall-face', wallId: rawWallId, side: 'left' })]: image,
    [surfaceKey({ kind: 'wall-face', wallId: rawWallId, side: 'right' })]: image,
  }
}

function drawsTexture(root: THREE.Object3D, texture: THREE.Texture): boolean {
  let drawn = false
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return
    const materials: THREE.Material[] = Array.isArray(object.material)
      ? object.material
      : [object.material]
    if (materials.some((material) => (material as { map?: unknown }).map === texture)) drawn = true
  })
  return drawn
}

describe('a scene view over the builder registry', () => {
  it('draws a group for each floor at its elevation, holding the furniture the registry built', () => {
    const view = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })

    view.update(
      inputOf(
        graphOf([groundFloor(), upperFloor()], {
          furniture: [chairOn(GROUND_FLOOR_ID), chairOn(UPPER_FLOOR_ID)],
        }),
      ),
    )

    const groups = floorGroups(view.root)
    expect(groups.map((group) => group.name)).toEqual(['floor:g', 'floor:u'])
    expect(groups.map((group) => group.position.y)).toEqual([0, UPPER_ELEVATION_MM])
    for (const group of groups) {
      expect(builtObjects(group).map((object) => object.userData.element.kind)).toEqual([
        'furniture',
      ])
    }
  })

  it('keeps the root and builds nothing again for an update with the same input', () => {
    const { build, builder } = markerBuilder()
    const view = viewWith(builder)
    const input = inputOf(graphOf([groundFloor()], { elements: { marker: [markerNode('m1')] } }))
    view.update(input)
    const root = view.root

    view.update({ ...input })

    expect(view.root).toBe(root)
    expect(build).toHaveBeenCalledTimes(1)
  })

  it('draws the ground plane alone and frames nothing for an empty graph', () => {
    const view = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })

    view.update(inputOf(graphOf([])))

    expect(view.root.children).toHaveLength(1)
    expect(view.root.children.every(isGroundPlane)).toBe(true)
    expect(view.extent.nearWallTargets).toEqual([])
    expect(view.extent.roomPolygons).toEqual([])
  })

  it('builds every node again when the edge overlay flips', () => {
    const { build, builder } = markerBuilder()
    const view = viewWith(builder)
    const graph = graphOf([groundFloor()], {
      furniture: [chairOn(GROUND_FLOOR_ID)],
      elements: { marker: [markerNode('m1')] },
    })
    const chair = { kind: 'furniture', id: 'chair-g' }
    view.update(inputOf(graph))
    const before = builtObjectFor(view.root, chair)

    view.update(inputOf(graph, { edgeOverlay: true }))

    expect(build).toHaveBeenCalledTimes(2)
    expect(builtObjectFor(view.root, chair)).toBeDefined()
    expect(builtObjectFor(view.root, chair)).not.toBe(before)
  })

  it('does not ask a builder for a kind with no node on the floor and no earlier build there', () => {
    const reconcile = vi.fn((): KindBuild => ({ group: new THREE.Group(), retired: [], top: 0 }))
    const view = viewWith({ kind: 'marker', reconcile })

    view.update(inputOf(wallGraph()))

    expect(reconcile).not.toHaveBeenCalled()
  })

  it('accepts showRoof and changes nothing yet', () => {
    const view = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
    const graph = wallGraph()
    view.update(inputOf(graph))
    const before = [...view.root.children]

    view.update(inputOf(graph, { showRoof: false }))

    expect(view.root.children).toHaveLength(before.length)
    before.forEach((child, index) => expect(view.root.children[index]).toBe(child))
  })
})

describe('what a scene view passes on to the scene', () => {
  it('gives the ground plane the ground appearance, and the flat lawn back without one', () => {
    const view = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
    const ground = heldAppearance()

    view.update(inputOf(wallGraph(), { ground }))
    expect(groundPlaneDrawsWith(onlyGroundPlane(view.root), ground)).toBe(true)

    view.update(inputOf(wallGraph()))
    expect(groundPlaneDrawsWith(onlyGroundPlane(view.root), undefined)).toBe(true)
  })

  it('draws the surface images on the builders output', () => {
    const view = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
    const texture = new THREE.Texture()
    markCacheHeld(texture)
    const graph = wallGraph()
    view.update(inputOf(graph))
    expect(drawsTexture(view.root, texture)).toBe(false)

    view.update(inputOf(graph, { images: imagesOnWall('w1', texture) }))

    expect(drawsTexture(view.root, texture)).toBe(true)
  })

  it('picks what the scene pick gives for the same ray over its root', () => {
    const view = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
    view.update(inputOf(wallGraph()))
    const camera = new THREE.PerspectiveCamera(60, 1, 1, CAMERA_FAR)
    camera.position.copy(worldAt({ x: AIM_X_MM, y: -CAMERA_BACK_MM }, CAMERA_HEIGHT_MM))
    camera.lookAt(worldAt({ x: AIM_X_MM, y: 0 }, CAMERA_HEIGHT_MM))
    camera.updateMatrixWorld(true)
    view.root.updateMatrixWorld(true)
    const request = { raycaster: new THREE.Raycaster(), camera, ndc: { x: 0, y: 0 } }

    const picked = view.pick(request)

    expect(picked.entityId).toBe('wall:w1')
    expect(picked).toEqual(pickSceneAt({ ...request, root: view.root }))
  })
})
