import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import {
  createSceneGraphDeriver,
  setStoryHeight,
  surfaceKey,
  type SceneGraph,
  type SurfaceRef,
} from '../../core'
import { projectDispatcher } from '../../core/commands/testing/sample-results'
import type { SurfaceImages } from '../materials/surface-image'
import { expectTheSamePattern, fromMinusY } from '../scene/room-band-wall-face-test-support'
import { GROUND, houseOf, UPPER } from './chimney-base-face-scene-test-support'
import type { SceneView } from './scene-view'
import { floorGroupOf, inputOf, viewWith, withPaintEntries } from './scene-view-test-support'

const HOUSE_WIDTH_MM = 10_000
const UPPER_ELEVATION_MM = 2700
const TALLER_STORY_MM = 2800
// After the move, a height in the band under the upper floor and one on the wall above it.
const IN_THE_BAND_MM = 2750
const ON_THE_UPPER_WALL_MM = 3000
const ALONG_THE_WALL_MM = 2500
// The move of the upper floor is a third of a tile, so a stale anchor shows.
const TILE_SIZE = { width: 300, height: 300 }

const CHIMNEY: SurfaceRef = { kind: 'chimney', chimneyId: 'stack' }

function facesOfWall(wallId: string): SurfaceRef[] {
  return (['left', 'right'] as const).map((side) => ({ kind: 'wall-face', wallId, side }))
}

function imagesOn(refs: SurfaceRef[], texture: THREE.Texture): SurfaceImages {
  const image = { appearance: { texture, tileSize: TILE_SIZE }, rotationDeg: 0 }
  return Object.fromEntries(refs.map((ref) => [surfaceKey(ref), image]))
}

function materialsOf(mesh: THREE.Mesh): THREE.MeshStandardMaterial[] {
  return [mesh.material].flat() as THREE.MeshStandardMaterial[]
}

function meshesDrawing(root: THREE.Object3D, texture: THREE.Texture): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = []
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return
    if (materialsOf(object).some((material) => material.map === texture)) meshes.push(object)
  })
  return meshes
}

/** The texture coordinates of everything on a floor that draws the texture. */
function anchorsOn(view: SceneView, floorId: string, texture: THREE.Texture): number[][] {
  return meshesDrawing(floorGroupOf(view.root, floorId), texture).map((mesh) =>
    Array.from(mesh.geometry.getAttribute('uv').array),
  )
}

function viewShowing(graph: SceneGraph, finish: ReturnType<typeof withPaintEntries>): SceneView {
  const view = viewWith()
  view.update(inputOf(graph, finish))
  return view
}

/** A two-story house on screen, and the step that makes its ground story taller. */
function twoStoryHouseOnScreen(images: SurfaceImages) {
  const project = houseOf(
    [
      { id: GROUND, elevation: 0, width: HOUSE_WIDTH_MM },
      { id: UPPER, elevation: UPPER_ELEVATION_MM, width: HOUSE_WIDTH_MM },
    ],
    GROUND,
  )
  const derive = createSceneGraphDeriver()
  const finish = withPaintEntries(images)
  const view = viewShowing(derive(project), finish)
  const moveUpperFloor = (): SceneGraph => {
    projectDispatcher(project).dispatch(setStoryHeight(GROUND, TALLER_STORY_MM))
    const graph = derive(project)
    view.update(inputOf(graph, finish))
    return graph
  }
  return { view, moveUpperFloor }
}

describe('an image finish on a floor that moved up in the live 3D view', () => {
  it.each<[string, SurfaceRef[]]>([
    ['a wall', facesOfWall(`${UPPER}-0`)],
    ['a chimney', [CHIMNEY]],
  ])('lies on %s of that floor as in a view built afresh', (_what, refs) => {
    const texture = new THREE.Texture()
    const images = imagesOn(refs, texture)
    const { view, moveUpperFloor } = twoStoryHouseOnScreen(images)

    const graph = moveUpperFloor()

    const fresh = anchorsOn(viewShowing(graph, withPaintEntries(images)), UPPER, texture)
    expect(fresh.length).toBeGreaterThan(0)
    expect(anchorsOn(view, UPPER, texture)).toEqual(fresh)
  })
})

describe('an image finish on an upper wall after its floor moved up', () => {
  it('still runs on over the band below the floor', () => {
    const images = imagesOn(facesOfWall(`${UPPER}-0`), new THREE.Texture())
    const { view, moveUpperFloor } = twoStoryHouseOnScreen(images)

    moveUpperFloor()
    view.root.updateMatrixWorld(true)

    expectTheSamePattern(view.root, fromMinusY(ALONG_THE_WALL_MM), {
      band: IN_THE_BAND_MM,
      wall: ON_THE_UPPER_WALL_MM,
    })
  })
})

describe('a wall finish on a floor that did not move', () => {
  it('keeps its meshes and their materials', () => {
    const texture = new THREE.Texture()
    const { view, moveUpperFloor } = twoStoryHouseOnScreen(
      imagesOn(facesOfWall(`${GROUND}-0`), texture),
    )
    const painted = () => meshesDrawing(floorGroupOf(view.root, GROUND), texture)
    const before = painted()
    const materialsBefore = before.flatMap(materialsOf)

    moveUpperFloor()

    const after = painted()
    expect(before.length).toBeGreaterThan(0)
    expect(after).toHaveLength(before.length)
    after.forEach((mesh, index) => expect(mesh).toBe(before[index]))
    after.flatMap(materialsOf).forEach((material, index) => {
      expect(material).toBe(materialsBefore[index])
    })
  })
})
