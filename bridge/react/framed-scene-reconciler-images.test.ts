import { describe, it, expect, vi } from 'vitest'
import { surfaceKey } from '../../core'
import type { SceneGraph, SceneNode, SurfaceTreatment } from '../../core'
import type { SurfaceImages } from '../../engine'
import { Mesh, Texture, findByEntityId } from '../../engine/testing'
import type { Object3D } from '../../engine/testing'
import {
  expectEachDisposedOnce,
  expectNoneDisposed,
  trackResources,
} from './dispose-tracking-test-support'
import { BUILTIN_ELEMENT_BUILDERS, createFramedSceneReconciler } from '../../engine'
import { graphOf } from '../../engine/scene-view/framed-scene-reconciler-dispose-test-support'
import { heldGrassAppearance } from './ground-plane-test-support'
import { groundFloorNode, oneWallGraph } from './one-wall-graph-test-support'

const TILE_MM = 600
const UPPER_ELEVATION_MM = 3000
const ELEVATION_SHIFT_IN_TILES = -5
const SHIFT_TOLERANCE = 1e-6
const GROUND_WALL_ID = 'wall:g1'
const UPPER_WALL_ID = 'wall:u1'

const noPaint = (): Record<string, SurfaceTreatment> => ({})

const upperFloorNode = (): SceneNode => ({
  id: 'floor:u',
  kind: 'floor',
  name: 'Upper',
  elevation: UPPER_ELEVATION_MM,
})

/** A ready image on both faces of the wall whose raw id is `rawWallId`. */
function imagesOnWall(rawWallId: string, texture: Texture): SurfaceImages {
  const image = { appearance: heldGrassAppearance(texture, TILE_MM), rotationDeg: 0 }
  return {
    [surfaceKey({ kind: 'wall-face', wallId: rawWallId, side: 'left' })]: image,
    [surfaceKey({ kind: 'wall-face', wallId: rawWallId, side: 'right' })]: image,
  }
}

/** The meshes under `root` that have `texture` as the map of one of their materials. */
function meshesDrawing(root: Object3D, texture: Texture): Mesh[] {
  const meshes: Mesh[] = []
  root.traverse((object) => {
    if (!(object instanceof Mesh)) return
    const materials = Array.isArray(object.material) ? object.material : [object.material]
    if (materials.some((material) => (material as { map?: unknown }).map === texture))
      meshes.push(object)
  })
  return meshes
}

function uvOf(root: Object3D, texture: Texture): number[] {
  const [mesh] = meshesDrawing(root, texture)
  const uv = mesh?.geometry.getAttribute('uv')
  if (uv === undefined) throw new Error('expected a mesh drawing the texture with a uv attribute')
  return Array.from(uv.array)
}

function wallGroupOf(root: Object3D, wallId: string): Object3D {
  const group = findByEntityId(root, wallId)
  if (group === null) throw new Error(`expected a group for ${wallId}`)
  return group
}

function isNear(value: number, expected: number): boolean {
  return Math.abs(value - expected) < SHIFT_TOLERANCE
}

function elevatedGraph(): SceneGraph {
  return oneWallGraph(upperFloorNode(), { id: UPPER_WALL_ID })
}

function groundGraph(): SceneGraph {
  return oneWallGraph(groundFloorNode(), { id: GROUND_WALL_ID })
}

describe('a floor of the framed scene follows the surface images it is given', () => {
  it('a floor is reused while paint and images are the same objects', () => {
    const reconciler = createFramedSceneReconciler({}, BUILTIN_ELEMENT_BUILDERS)
    const graph = groundGraph()
    const paint = noPaint()
    reconciler.setSurfaceImages(imagesOnWall('g1', new Texture()))
    const first = reconciler.reconcile(graph, paint)

    const second = reconciler.reconcile(graph, paint)

    expect(second).toBe(first)
    expect(wallGroupOf(second.root, GROUND_WALL_ID)).toBe(wallGroupOf(first.root, GROUND_WALL_ID))
  })

  it('a floor is rebuilt when a texture turns ready', () => {
    const reconciler = createFramedSceneReconciler({}, BUILTIN_ELEMENT_BUILDERS)
    const graph = groundGraph()
    const paint = noPaint()
    const texture = new Texture()
    const tinted = reconciler.reconcile(graph, paint)

    reconciler.setSurfaceImages(imagesOnWall('g1', texture))
    const drawn = reconciler.reconcile(graph, paint)

    expect(wallGroupOf(drawn.root, GROUND_WALL_ID)).not.toBe(
      wallGroupOf(tinted.root, GROUND_WALL_ID),
    )
    expect(meshesDrawing(tinted.root, texture)).toHaveLength(0)
    expect(meshesDrawing(drawn.root, texture).length).toBeGreaterThan(0)
    expect(uvOf(drawn.root, texture).length).toBeGreaterThan(0)
  })

  it('the replaced floor is freed only after the new scene is reported attached', () => {
    const reconciler = createFramedSceneReconciler({}, BUILTIN_ELEMENT_BUILDERS)
    const graph = groundGraph()
    const paint = noPaint()
    const texture = new Texture()
    const disposeTexture = vi.spyOn(texture, 'dispose')
    const tinted = reconciler.reconcile(graph, paint)
    const replaced = trackResources(wallGroupOf(tinted.root, GROUND_WALL_ID))

    reconciler.setSurfaceImages(imagesOnWall('g1', texture))
    const drawn = reconciler.reconcile(graph, paint)
    const current = trackResources(wallGroupOf(drawn.root, GROUND_WALL_ID))

    expectNoneDisposed(replaced)
    reconciler.releaseRetired(drawn)
    expectEachDisposedOnce(replaced)
    expectNoneDisposed(current)
    expect(disposeTexture).not.toHaveBeenCalled()
  })

  it('the wall coordinates use the floor elevation', () => {
    const groundTexture = new Texture()
    const upperTexture = new Texture()
    const ground = createFramedSceneReconciler({}, BUILTIN_ELEMENT_BUILDERS)
    ground.setSurfaceImages(imagesOnWall('g1', groundTexture))
    const upper = createFramedSceneReconciler({}, BUILTIN_ELEMENT_BUILDERS)
    upper.setSurfaceImages(imagesOnWall('u1', upperTexture))

    const onGround = uvOf(ground.reconcile(groundGraph(), noPaint()).root, groundTexture)
    const onUpper = uvOf(upper.reconcile(elevatedGraph(), noPaint()).root, upperTexture)

    expect(onUpper).toHaveLength(onGround.length)
    const shifts = onUpper.map((value, index) => value - (onGround[index] ?? 0))
    const shiftedU = shifts.filter((_, index) => index % 2 === 0)
    const shiftedV = shifts.filter((_, index) => index % 2 === 1)
    expect(shiftedU.every((shift) => isNear(shift, 0))).toBe(true)
    expect(shiftedV.some((shift) => isNear(shift, ELEVATION_SHIFT_IN_TILES))).toBe(true)
    expect(
      shiftedV.every((shift) => isNear(shift, 0) || isNear(shift, ELEVATION_SHIFT_IN_TILES)),
    ).toBe(true)
  })
})

describe('the empty graph follows the surface images it is given', () => {
  it('an empty graph reuses its scene while paint and images are the same objects', () => {
    const reconciler = createFramedSceneReconciler({}, BUILTIN_ELEMENT_BUILDERS)
    const graph = graphOf([], [])
    const paint = noPaint()
    reconciler.setSurfaceImages(imagesOnWall('g1', new Texture()))
    const first = reconciler.reconcile(graph, paint)

    const second = reconciler.reconcile(graph, paint)

    expect(second.root).toBe(first.root)
  })

  it('an empty graph is rebuilt when its images change', () => {
    const reconciler = createFramedSceneReconciler({}, BUILTIN_ELEMENT_BUILDERS)
    const graph = graphOf([], [])
    const paint = noPaint()
    reconciler.setSurfaceImages(imagesOnWall('g1', new Texture()))
    const first = reconciler.reconcile(graph, paint)
    const replaced = trackResources(first.root)

    reconciler.setSurfaceImages(imagesOnWall('g1', new Texture()))
    const second = reconciler.reconcile(graph, paint)
    reconciler.releaseRetired(second)

    expect(second.root).not.toBe(first.root)
    expectEachDisposedOnce(replaced)
  })
})
