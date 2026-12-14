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
import { graphOf } from '../../engine/scene-view/framed-scene-reconciler-dispose-test-support'
import { heldGrassAppearance } from './ground-plane-test-support'
import { groundFloorNode, oneWallGraph } from './one-wall-graph-test-support'
import { builtinView, updateAndFrame } from './scene-view-once-test-support'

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

function twoFloorGraph(): SceneGraph {
  const ground = groundGraph()
  const upper = elevatedGraph()
  return {
    ...ground,
    nodes: [...ground.nodes, ...upper.nodes],
    walls: [...ground.walls, ...upper.walls],
  }
}

describe('a floor of the framed scene follows the surface images it is given', () => {
  it('a texture that turns ready on one floor leaves the other floor built as it was', () => {
    const view = builtinView()
    const graph = twoFloorGraph()
    const paint = noPaint()
    const first = updateAndFrame(view, { graph, paint })
    const groundBefore = wallGroupOf(first.root, GROUND_WALL_ID)
    const upperBefore = wallGroupOf(first.root, UPPER_WALL_ID)

    const second = updateAndFrame(view, { graph, paint, images: imagesOnWall('g1', new Texture()) })

    expect(wallGroupOf(second.root, GROUND_WALL_ID)).not.toBe(groundBefore)
    expect(wallGroupOf(second.root, UPPER_WALL_ID)).toBe(upperBefore)
  })

  it('a floor is reused while paint and images are the same objects', () => {
    const view = builtinView()
    const graph = groundGraph()
    const paint = noPaint()
    const images = imagesOnWall('g1', new Texture())
    const first = updateAndFrame(view, { graph, paint, images })

    const second = updateAndFrame(view, { graph, paint, images })

    expect(second.root).toBe(first.root)
    expect(wallGroupOf(second.root, GROUND_WALL_ID)).toBe(wallGroupOf(first.root, GROUND_WALL_ID))
  })

  it('a floor is rebuilt when a texture turns ready', () => {
    const view = builtinView()
    const graph = groundGraph()
    const paint = noPaint()
    const texture = new Texture()
    const tinted = updateAndFrame(view, { graph, paint })

    const drawn = updateAndFrame(view, { graph, paint, images: imagesOnWall('g1', texture) })

    expect(wallGroupOf(drawn.root, GROUND_WALL_ID)).not.toBe(
      wallGroupOf(tinted.root, GROUND_WALL_ID),
    )
    expect(meshesDrawing(tinted.root, texture)).toHaveLength(0)
    expect(meshesDrawing(drawn.root, texture).length).toBeGreaterThan(0)
    expect(uvOf(drawn.root, texture).length).toBeGreaterThan(0)
  })

  it('the replaced floor is freed only after the new scene is reported drawn', () => {
    const view = builtinView()
    const graph = groundGraph()
    const paint = noPaint()
    const texture = new Texture()
    const disposeTexture = vi.spyOn(texture, 'dispose')
    const tinted = updateAndFrame(view, { graph, paint })
    const replaced = trackResources(wallGroupOf(tinted.root, GROUND_WALL_ID))

    const drawn = updateAndFrame(view, { graph, paint, images: imagesOnWall('g1', texture) })
    const current = trackResources(wallGroupOf(drawn.root, GROUND_WALL_ID))

    expectNoneDisposed(replaced)
    view.frameDrawn()
    expectEachDisposedOnce(replaced)
    expectNoneDisposed(current)
    expect(disposeTexture).not.toHaveBeenCalled()
  })

  it('the wall coordinates use the floor elevation', () => {
    const groundTexture = new Texture()
    const upperTexture = new Texture()

    const onGround = uvOf(
      updateAndFrame(builtinView(), {
        graph: groundGraph(),
        paint: noPaint(),
        images: imagesOnWall('g1', groundTexture),
      }).root,
      groundTexture,
    )
    const onUpper = uvOf(
      updateAndFrame(builtinView(), {
        graph: elevatedGraph(),
        paint: noPaint(),
        images: imagesOnWall('u1', upperTexture),
      }).root,
      upperTexture,
    )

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
    const view = builtinView()
    const graph = graphOf([], [])
    const paint = noPaint()
    const images = imagesOnWall('g1', new Texture())
    const first = updateAndFrame(view, { graph, paint, images })

    const second = updateAndFrame(view, { graph, paint, images })

    expect(second.root).toBe(first.root)
  })

  it('an empty graph is rebuilt when its images change', () => {
    const view = builtinView()
    const graph = graphOf([], [])
    const paint = noPaint()
    const first = updateAndFrame(view, { graph, paint, images: imagesOnWall('g1', new Texture()) })
    const replaced = trackResources(first.root)

    const second = updateAndFrame(view, { graph, paint, images: imagesOnWall('g1', new Texture()) })
    view.frameDrawn()

    expect(second.root).not.toBe(first.root)
    expectEachDisposedOnce(replaced)
  })
})
