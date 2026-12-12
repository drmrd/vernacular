import { describe, it, expect, vi } from 'vitest'
import { refreshGroundPlane } from '../../engine'
import { onlyGroundPlane } from './ground-plane-test-support'
import { groundFloorGraph } from './one-wall-graph-test-support'
import { builtinView, updateAndFrame } from './scene-view-once-test-support'
import { Texture, sceneOnce } from '../../engine/testing'
import { groundPlaneDrawsWith, isGroundPlane, markCacheHeld } from '../../engine'
import type { SceneRoot, TextureAppearance } from '../../engine'
import type { SceneGraph, SurfaceTreatment } from '../../core'

const TILE_MM = 2000
const SMALLER_TILE_MM = 1000
const RAISED_GRADE_MM = 300

const graph = groundFloorGraph()

function heldTexture(): { texture: Texture; dispose: ReturnType<typeof vi.fn> } {
  const texture = new Texture()
  const dispose = vi.fn()
  texture.dispose = dispose
  markCacheHeld(texture)
  return { texture, dispose }
}

function appearanceOf(texture: Texture, tile = TILE_MM): TextureAppearance {
  return { texture, tileSize: { width: tile, height: tile } }
}

function planesOn(root: SceneRoot) {
  return root.children.filter((child) => isGroundPlane(child))
}

function sceneWithTexturedGround() {
  const { root } = sceneOnce(graph)
  const appearance = appearanceOf(heldTexture().texture)
  refreshGroundPlane(root, { gradeElevation: 0, appearance })
  const [first] = planesOn(root)
  return { root, appearance, first }
}

describe('the scene view ground appearance', () => {
  it('draws the ground with the appearance in its view options', () => {
    const appearance = appearanceOf(heldTexture().texture)

    const { root } = sceneOnce(graph, { ground: appearance })

    const [plane] = planesOn(root)
    expect(plane && groundPlaneDrawsWith(plane, appearance)).toBe(true)
  })
})

describe('refreshGroundPlane with a textured ground', () => {
  it('swaps the flat plane for one that draws with the appearance', () => {
    const { root } = sceneOnce(graph)
    const appearance = appearanceOf(heldTexture().texture)

    refreshGroundPlane(root, { gradeElevation: 0, appearance })

    expect(groundPlaneDrawsWith(onlyGroundPlane(root), appearance)).toBe(true)
  })

  it('keeps a plane that already draws with the same ground', () => {
    const { root, appearance, first } = sceneWithTexturedGround()

    refreshGroundPlane(root, { gradeElevation: 0, appearance })

    expect(planesOn(root)).toHaveLength(1)
    expect(planesOn(root)[0]).toBe(first)
  })

  it('seats a new textured plane at a changed grade', () => {
    const { root, appearance, first } = sceneWithTexturedGround()

    refreshGroundPlane(root, { gradeElevation: RAISED_GRADE_MM, appearance })

    const plane = onlyGroundPlane(root)
    expect(plane).not.toBe(first)
    expect(plane.position.y).toBe(RAISED_GRADE_MM)
    expect(groundPlaneDrawsWith(plane, appearance)).toBe(true)
  })

  it('replaces the plane when only the tile size changes', () => {
    const { root } = sceneOnce(graph)
    const { texture } = heldTexture()
    refreshGroundPlane(root, { gradeElevation: 0, appearance: appearanceOf(texture) })
    const [first] = planesOn(root)
    const smaller = appearanceOf(texture, SMALLER_TILE_MM)

    refreshGroundPlane(root, { gradeElevation: 0, appearance: smaller })

    const plane = onlyGroundPlane(root)
    expect(plane).not.toBe(first)
    expect(groundPlaneDrawsWith(plane, smaller)).toBe(true)
  })

  it('gives a flat plane again when the appearance is taken away', () => {
    const { root } = sceneOnce(graph)
    refreshGroundPlane(root, { gradeElevation: 0, appearance: appearanceOf(heldTexture().texture) })

    refreshGroundPlane(root, { gradeElevation: 0, appearance: undefined })

    expect(groundPlaneDrawsWith(onlyGroundPlane(root), undefined)).toBe(true)
  })

  it('never frees a held texture while swapping planes', () => {
    const { root } = sceneOnce(graph)
    const { texture, dispose } = heldTexture()

    refreshGroundPlane(root, { gradeElevation: 0, appearance: appearanceOf(texture) })
    refreshGroundPlane(root, { gradeElevation: RAISED_GRADE_MM, appearance: appearanceOf(texture) })
    refreshGroundPlane(root, { gradeElevation: 0, appearance: undefined })

    expect(dispose).not.toHaveBeenCalled()
  })
})

describe('a scene view ground', () => {
  it('sits flat at the grade after a rebuild and again on a cache hit', () => {
    const view = builtinView()
    const raised: SceneGraph = { ...graph, gradeElevation: RAISED_GRADE_MM }
    const paint: Record<string, SurfaceTreatment> = {}

    const first = updateAndFrame(view, { graph: raised, paint })
    const built = onlyGroundPlane(first.root)
    expect(built.position.y).toBe(RAISED_GRADE_MM)
    expect(groundPlaneDrawsWith(built, undefined)).toBe(true)

    const second = updateAndFrame(view, { graph: raised, paint })
    expect(second.root).toBe(first.root)
    expect(onlyGroundPlane(second.root).position.y).toBe(RAISED_GRADE_MM)
  })
})
