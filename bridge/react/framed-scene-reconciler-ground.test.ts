import { describe, it, expect, vi } from 'vitest'
import { onlyGroundPlane } from './ground-plane-test-support'
import { ONE_WALL_LENGTH_MM, groundFloorNode, oneWallGraph } from './one-wall-graph-test-support'
import { Mesh, Texture, findByEntityId } from '../../engine/testing'
import { groundPlaneDrawsWith, markCacheHeld } from '../../engine'
import type { TextureAppearance } from '../../engine'
import type { SceneGraph, SceneNode, SurfaceTreatment } from '../../core'
import { emptySceneGraph } from '../../core/scene/scene-graph-test-fixtures'
import { builtinView, updateAndFrame } from './scene-view-once-test-support'

const TILE_MM = 2000
const MOVED_WALL_LENGTH_MM = 3000
const WALL_ID = 'wall:g1'

const graphWithWall = (floor: SceneNode, length = ONE_WALL_LENGTH_MM): SceneGraph =>
  oneWallGraph(floor, { id: WALL_ID, length })

function heldAppearance(): { appearance: TextureAppearance; dispose: ReturnType<typeof vi.fn> } {
  const texture = new Texture()
  const dispose = vi.fn()
  texture.dispose = dispose
  markCacheHeld(texture)
  return { appearance: { texture, tileSize: { width: TILE_MM, height: TILE_MM } }, dispose }
}

const noPaint = (): Record<string, SurfaceTreatment> => ({})

describe('a ground appearance reaches the ground of a stacked scene', () => {
  it('lets an unchanged scene take it in place', () => {
    const view = builtinView()
    const graph = graphWithWall(groundFloorNode())
    const paint = noPaint()
    const { appearance } = heldAppearance()
    const first = updateAndFrame(view, { graph, paint })
    const wallGroup = findByEntityId(first.root, WALL_ID)

    const second = updateAndFrame(view, { graph, paint, ground: appearance })

    expect(second.root).toBe(first.root)
    expect(findByEntityId(second.root, WALL_ID)).toBe(wallGroup)
    expect(groundPlaneDrawsWith(onlyGroundPlane(second.root), appearance)).toBe(true)
  })

  it('seats a rebuilt floor set on it', () => {
    const view = builtinView()
    const paint = noPaint()
    const { appearance } = heldAppearance()
    updateAndFrame(view, { graph: graphWithWall(groundFloorNode()), paint })

    const moved = updateAndFrame(view, {
      graph: graphWithWall(groundFloorNode(), MOVED_WALL_LENGTH_MM),
      paint,
      ground: appearance,
    })

    expect(groundPlaneDrawsWith(onlyGroundPlane(moved.root), appearance)).toBe(true)
  })

  it('gives the flat lawn back when it is taken away, and never frees a held texture', () => {
    const view = builtinView()
    const paint = noPaint()
    const { appearance, dispose } = heldAppearance()
    updateAndFrame(view, { graph: graphWithWall(groundFloorNode()), paint, ground: appearance })
    const moved = graphWithWall(groundFloorNode(), MOVED_WALL_LENGTH_MM)
    updateAndFrame(view, { graph: moved, paint, ground: appearance })

    const flat = updateAndFrame(view, { graph: moved, paint })
    view.frameDrawn()

    expect(groundPlaneDrawsWith(onlyGroundPlane(flat.root), undefined)).toBe(true)
    expect(dispose).not.toHaveBeenCalled()
  })

  it('dispose frees the ground plane of the scene but never a held ground texture', () => {
    const view = builtinView()
    const graph = graphWithWall(groundFloorNode())
    const paint = noPaint()
    const { appearance, dispose } = heldAppearance()
    updateAndFrame(view, { graph, paint })
    const scene = updateAndFrame(view, { graph, paint, ground: appearance })
    const plane = onlyGroundPlane(scene.root)
    if (!(plane instanceof Mesh) || Array.isArray(plane.material))
      throw new Error('expected a ground plane mesh with one material')
    const planeMaterialDispose = vi.spyOn(plane.material, 'dispose')

    view.dispose()

    expect(planeMaterialDispose).toHaveBeenCalled()
    expect(dispose).not.toHaveBeenCalled()
  })

  it('lets a cached scene of an empty graph take it in place', () => {
    const view = builtinView()
    const graph = emptySceneGraph()
    const paint = noPaint()
    const { appearance } = heldAppearance()
    const first = updateAndFrame(view, { graph, paint })

    const second = updateAndFrame(view, { graph, paint, ground: appearance })

    expect(second.root).toBe(first.root)
    expect(groundPlaneDrawsWith(onlyGroundPlane(second.root), appearance)).toBe(true)
  })

  it('seats a new scene of an empty graph on it', () => {
    const view = builtinView()
    const { appearance } = heldAppearance()

    const scene = updateAndFrame(view, {
      graph: emptySceneGraph(),
      paint: noPaint(),
      ground: appearance,
    })

    expect(groundPlaneDrawsWith(onlyGroundPlane(scene.root), appearance)).toBe(true)
  })
})
