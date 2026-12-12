import * as THREE from 'three'
import { describe, expect, it, vi } from 'vitest'

import { markCacheHeld } from '../scene/dispose-object'
import { BUILTIN_ELEMENT_BUILDERS } from './builtin-builders'
import { createSceneView } from './scene-view'
import {
  NO_RESOURCES,
  geometriesIn,
  graphA,
  graphB,
  graphC,
  groundFloor,
  show,
  updateAndLook,
  watchGeometries,
} from './scene-view-resources-test-support'
import {
  builtObjectFor,
  drawsTexture,
  floorGroups,
  graphOf,
  imagesOnWall,
  inputOf,
  markerBuilder,
  markerNode,
  viewWith,
} from './scene-view-test-support'

const MARKER_SIDE_MM = 10

describe('the resources a scene view holds', () => {
  it('counts the same after the scene changes and comes back', () => {
    const view = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
    show(view, [inputOf(graphA())])
    const recorded = view.resourceCounts()

    show(view, [inputOf(graphB()), inputOf(graphC()), inputOf(graphA())])

    expect(view.resourceCounts()).toEqual(recorded)
    expect(recorded.geometries).toBeGreaterThan(0)
  })

  it('frees the geometry an update retires after the frame is drawn, not before', () => {
    const view = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
    const watcher = watchGeometries(view)
    updateAndLook(view, watcher, inputOf(graphA()))

    updateAndLook(view, watcher, inputOf(graphB()))

    const retired = watcher.retired()
    expect(retired.length).toBeGreaterThan(0)
    expect(retired.map(watcher.disposalsOf)).toEqual(retired.map(() => 0))
    view.frameDrawn()
    expect(retired.map(watcher.disposalsOf)).toEqual(retired.map(() => 1))
  })

  it('frees what several updates retired with one frame, and counts as if each frame was drawn', () => {
    const view = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
    const watcher = watchGeometries(view)
    updateAndLook(view, watcher, inputOf(graphA()))
    view.frameDrawn()
    updateAndLook(view, watcher, inputOf(graphB()))
    updateAndLook(view, watcher, inputOf(graphC()))

    view.frameDrawn()

    const retired = watcher.retired()
    expect(retired.length).toBeGreaterThan(0)
    expect(retired.map(watcher.disposalsOf)).toEqual(retired.map(() => 1))
    const eachFrame = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
    show(eachFrame, [inputOf(graphA()), inputOf(graphB()), inputOf(graphC())])
    expect(view.resourceCounts()).toEqual(eachFrame.resourceCounts())
  })

  it('frees every object of the old builds after the edge overlay flips', () => {
    const view = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
    const watcher = watchGeometries(view)
    updateAndLook(view, watcher, inputOf(graphA()))
    updateAndLook(view, watcher, inputOf(graphB()))
    updateAndLook(view, watcher, inputOf(graphB(), { edgeOverlay: true }))

    view.frameDrawn()

    const retired = watcher.retired()
    expect(retired.length).toBeGreaterThan(0)
    expect(retired.map(watcher.disposalsOf)).toEqual(retired.map(() => 1))
  })

  it('frees the retired and the displayed objects on dispose, once, and counts nothing after', () => {
    const view = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
    const watcher = watchGeometries(view)
    updateAndLook(view, watcher, inputOf(graphA()))
    updateAndLook(view, watcher, inputOf(graphC()))

    view.dispose()
    const afterFirst = watcher.all().map(watcher.disposalsOf)
    view.dispose()

    expect(afterFirst.length).toBeGreaterThan(0)
    expect(afterFirst.every((times) => times > 0)).toBe(true)
    expect(watcher.all().map(watcher.disposalsOf)).toEqual(afterFirst)
    expect(view.resourceCounts()).toEqual(NO_RESOURCES)
  })

  it('builds the scene again from nothing when it is updated after dispose', () => {
    const view = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
    show(view, [inputOf(graphC())])
    const recorded = view.resourceCounts()
    const before = geometriesIn(view.root)
    view.dispose()

    show(view, [inputOf(graphC())])

    expect(floorGroups(view.root)).toHaveLength(1)
    expect(view.resourceCounts()).toEqual(recorded)
    expect([...geometriesIn(view.root)].some((geometry) => before.has(geometry))).toBe(false)
  })

  it('leaves a texture the image texture cache holds out of the counts and out of dispose', () => {
    const view = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
    show(view, [inputOf(graphA())])
    const withoutImages = view.resourceCounts()
    const texture = new THREE.Texture()
    markCacheHeld(texture)
    const dispose = vi.spyOn(texture, 'dispose')

    show(view, [inputOf(graphA(), { images: imagesOnWall('w1', texture) })])

    expect(drawsTexture(view.root, texture)).toBe(true)
    expect(view.resourceCounts().textures).toBe(withoutImages.textures)
    view.dispose()
    expect(dispose).not.toHaveBeenCalled()
  })

  it('frees the object of a kind once its last node is gone', () => {
    const geometry = new THREE.BoxGeometry(MARKER_SIDE_MM, MARKER_SIDE_MM, MARKER_SIDE_MM)
    const dispose = vi.spyOn(geometry, 'dispose')
    const { builder } = markerBuilder(() => new THREE.Mesh(geometry, new THREE.MeshBasicMaterial()))
    const view = viewWith(builder)
    show(view, [inputOf(graphOf([groundFloor()], { elements: { marker: [markerNode('m1')] } }))])
    expect(builtObjectFor(view.root, { kind: 'marker', id: 'm1' })).toBeDefined()
    const holding = view.resourceCounts()

    show(view, [inputOf(graphOf([groundFloor()]))])

    expect(dispose).toHaveBeenCalled()
    expect(view.resourceCounts().geometries).toBeLessThan(holding.geometries)
  })
})
