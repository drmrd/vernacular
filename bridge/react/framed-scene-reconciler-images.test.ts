import { describe, it, expect, vi } from 'vitest'
import {
  createChimney,
  createEmptyProject,
  createFloor,
  createWall,
  deriveSceneGraph,
  surfaceKey,
} from '../../core'
import type { SceneGraph, SceneNode, SurfaceRef, SurfaceTreatment } from '../../core'
import { sampleRoof } from '../../core/roof/roof-samples-test-support'
import type { SurfaceImage, SurfaceImages } from '../../engine'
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

// Clear of the roof and the chimney on the ground floor, so the upper floor holds no part of them.
const HOUSE_UPPER_ELEVATION_MM = 20000
const HOUSE_SIZE_MM = { x: 10000, y: 6000 }
const CHIMNEY_ID = 'stack'
const ROOF_ID = 'roof-sample'
const QUARTER_TURN_DEG = 90

/** A ground floor with a wall, the sample roof and one chimney, under an upper floor with a wall. */
function twoFloorHouseGraph(): SceneGraph {
  const wall = (id: string) =>
    createWall({ x: 0, y: 0 }, { x: HOUSE_SIZE_MM.x, y: HOUSE_SIZE_MM.y }, { id })
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  return deriveSceneGraph({
    ...project,
    floors: [
      {
        ...createFloor('Ground', { id: 'g', elevation: 0, walls: [wall('g1')] }),
        roofs: [sampleRoof()],
      },
      createFloor('Upper', { id: 'u', elevation: HOUSE_UPPER_ELEVATION_MM, walls: [wall('u1')] }),
    ],
    chimneys: [createChimney({ id: CHIMNEY_ID, position: { x: 8500, y: 1000 }, baseFloorId: 'g' })],
  })
}

function readyImage(rotationDeg = 0): SurfaceImage {
  return { appearance: heldGrassAppearance(new Texture(), TILE_MM), rotationDeg }
}

function imageOn(ref: SurfaceRef, image: SurfaceImage = readyImage()): SurfaceImages {
  return { [surfaceKey(ref)]: image }
}

/** Which floors keep the wall group they had after the images change from `before` to `after`. */
function floorsReusedWhenImagesChange(
  before: SurfaceImages,
  after: SurfaceImages,
): { ground: boolean; upper: boolean } {
  const view = builtinView()
  const graph = twoFloorHouseGraph()
  const paint = noPaint()
  const first = updateAndFrame(view, { graph, paint, images: before })
  const groundBefore = wallGroupOf(first.root, GROUND_WALL_ID)
  const upperBefore = wallGroupOf(first.root, UPPER_WALL_ID)

  const second = updateAndFrame(view, { graph, paint, images: after })

  return {
    ground: wallGroupOf(second.root, GROUND_WALL_ID) === groundBefore,
    upper: wallGroupOf(second.root, UPPER_WALL_ID) === upperBefore,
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

describe('only the floors whose surface images changed are rebuilt', () => {
  const upperWallImages = (): SurfaceImages => imagesOnWall('u1', new Texture())

  it.each([
    ['a floor finish', { kind: 'floor', floorId: 'g' }],
    ['a ceiling finish', { kind: 'ceiling', floorId: 'g' }],
    ['a roof trim', { kind: 'roof-trim', roofId: ROOF_ID }],
    ['a chimney', { kind: 'chimney', chimneyId: CHIMNEY_ID }],
  ] as [string, SurfaceRef][])('an image turning ready on %s rebuilds only its floor', (_, ref) => {
    const upper = upperWallImages()

    const reused = floorsReusedWhenImagesChange(upper, { ...upper, ...imageOn(ref) })

    expect(reused).toEqual({ ground: false, upper: true })
  })

  it('an image that is removed rebuilds only its floor', () => {
    const upper = upperWallImages()
    const ground = imagesOnWall('g1', new Texture())

    const reused = floorsReusedWhenImagesChange({ ...ground, ...upper }, upper)

    expect(reused).toEqual({ ground: false, upper: true })
  })

  it('an image that turns to another angle rebuilds only its floor', () => {
    const upper = upperWallImages()
    const ground = { appearance: heldGrassAppearance(new Texture(), TILE_MM) }
    const groundKey = surfaceKey({ kind: 'floor', floorId: 'g' })

    const reused = floorsReusedWhenImagesChange(
      { ...upper, [groundKey]: { ...ground, rotationDeg: 0 } },
      { ...upper, [groundKey]: { ...ground, rotationDeg: QUARTER_TURN_DEG } },
    )

    expect(reused).toEqual({ ground: false, upper: true })
  })

  it('the same images in another order rebuild no floor', () => {
    const ground = imagesOnWall('g1', new Texture())
    const upper = upperWallImages()

    const reused = floorsReusedWhenImagesChange({ ...ground, ...upper }, { ...upper, ...ground })

    expect(reused).toEqual({ ground: true, upper: true })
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
