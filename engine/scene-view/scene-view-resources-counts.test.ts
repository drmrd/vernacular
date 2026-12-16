import * as THREE from 'three'
import { describe, expect, it, vi } from 'vitest'

import { colorFromHex, patternTreatment, solidTreatment, surfaceKey } from '../../core'
import { squareRoomNode } from './element-builder-test-support'
import { markCacheHeld } from '../scene/dispose-object'
import { BUILTIN_ELEMENT_BUILDERS } from './builtin-builders'
import { countSceneResources } from './scene-resource-counts'
import { createSceneView, type SceneView } from './scene-view'
import {
  NO_RESOURCES,
  graphA,
  graphB,
  graphC,
  groundFloor,
  show,
  updateAndLook,
  watchGeometries,
} from './scene-view-resources-test-support'
import {
  GROUND_FLOOR_ID,
  graphOf,
  inputOf,
  markerBuilder,
  markerNode,
  viewWith,
} from './scene-view-test-support'

const SIDE_MM = 10
const ONE_GEOMETRY_ONE_MATERIAL = { geometries: 1, materials: 1, textures: 0 }
const ONE_TEXTURE = { geometries: 1, materials: 1, textures: 1 }

const withMarker = () =>
  inputOf(graphOf([groundFloor()], { elements: { marker: [markerNode('m')] } }))
const withoutMarker = () => inputOf(graphOf([groundFloor()]))
const box = () => new THREE.BoxGeometry(SIDE_MM, SIDE_MM, SIDE_MM)

function countsMinus(view: SceneView, empty: SceneView) {
  const [shown, base] = [view.resourceCounts(), empty.resourceCounts()]
  return {
    geometries: shown.geometries - base.geometries,
    materials: shown.materials - base.materials,
    textures: shown.textures - base.textures,
  }
}

/** A view with the marker kind built by `make`, one showing the marker and one showing none. */
function viewsOf(make: () => THREE.Object3D) {
  const { builder } = markerBuilder(make)
  const [shown, empty] = [viewWith(builder), viewWith(builder)]
  show(shown, [withMarker()])
  show(empty, [withoutMarker()])
  return { shown, empty }
}

describe('what a scene view counts', () => {
  it('counts what an update retired until the frame that frees it is drawn', () => {
    const drawn = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
    const waiting = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
    show(drawn, [inputOf(graphA())])
    show(waiting, [inputOf(graphA())])

    show(drawn, [inputOf(graphB())])
    waiting.update(inputOf(graphB()))

    expect(waiting.resourceCounts().geometries).toBeGreaterThan(drawn.resourceCounts().geometries)
  })

  it('counts more for a view that never draws a frame than for one that draws each', () => {
    const drawn = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
    const never = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
    const inputs = [inputOf(graphA()), inputOf(graphB()), inputOf(graphC()), inputOf(graphA())]

    show(drawn, inputs)
    for (const input of inputs) never.update(input)

    expect(never.resourceCounts().geometries).toBeGreaterThan(drawn.resourceCounts().geometries)
  })

  it('counts a geometry and a material two meshes share once', () => {
    const [geometry, material] = [box(), new THREE.MeshBasicMaterial()]
    const { shown, empty } = viewsOf(() =>
      new THREE.Group().add(new THREE.Mesh(geometry, material), new THREE.Mesh(geometry, material)),
    )

    expect(countsMinus(shown, empty)).toEqual(ONE_GEOMETRY_ONE_MATERIAL)
  })

  it('counts a texture a material carries, and frees it with the object', () => {
    const texture = new THREE.Texture()
    const dispose = vi.spyOn(texture, 'dispose')
    const { shown, empty } = viewsOf(
      () => new THREE.Mesh(box(), new THREE.MeshBasicMaterial({ map: texture })),
    )
    expect(countsMinus(shown, empty)).toEqual(ONE_TEXTURE)

    show(shown, [withoutMarker()])

    expect(dispose).toHaveBeenCalled()
    expect(countsMinus(shown, empty)).toEqual(NO_RESOURCES)
  })
})

describe('what a scene view leaves to the owner of a held resource', () => {
  function heldMarker() {
    const texture = new THREE.Texture()
    const material = new THREE.MeshBasicMaterial({ map: texture })
    const geometry = box()
    for (const held of [texture, material, geometry]) markCacheHeld(held)
    return { texture, material, geometry }
  }

  it('does not count a held geometry, material, or texture', () => {
    const { geometry, material } = heldMarker()
    const { shown, empty } = viewsOf(() => new THREE.Mesh(geometry, material))

    expect(countsMinus(shown, empty)).toEqual(NO_RESOURCES)
  })

  it('does not free a held geometry, material, or texture, on a frame or on dispose', () => {
    const { geometry, material, texture } = heldMarker()
    const disposals = [geometry, material, texture].map((held) => vi.spyOn(held, 'dispose'))
    const { shown } = viewsOf(() => new THREE.Mesh(geometry, material))

    show(shown, [withoutMarker()])
    shown.dispose()

    for (const dispose of disposals) expect(dispose).not.toHaveBeenCalled()
  })
})

describe('a scene view disposed after an edge overlay flip', () => {
  it('frees the objects of both the old and the new builds and counts nothing', () => {
    const view = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
    const watcher = watchGeometries(view)
    updateAndLook(view, watcher, inputOf(graphA()))
    updateAndLook(view, watcher, inputOf(graphA(), { edgeOverlay: true }))

    view.dispose()

    const seen = watcher.all()
    expect(seen.length).toBeGreaterThan(0)
    expect(seen.map(watcher.disposalsOf).every((times) => times > 0)).toBe(true)
    expect(view.resourceCounts()).toEqual(NO_RESOURCES)
  })
})

describe('a scene view with no scene', () => {
  it('refuses to show one before its first update and after dispose', () => {
    const view = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
    expect(() => view.root).toThrow(/no scene/)

    show(view, [inputOf(graphA())])
    view.dispose()

    expect(() => view.root).toThrow(/no scene/)
  })
})

const PAINT_HEXES = ['#aa5500', '#0055aa']
const paintOf = (hex: string) => ({
  [surfaceKey({ kind: 'floor', floorId: GROUND_FLOOR_ID })]: solidTreatment(
    colorFromHex(hex),
    'matte',
  ),
})
const noFloors = () => inputOf(graphOf([]))

describe('what a scene view counts for an empty scene', () => {
  it('holds the resources of an empty scene until it is disposed', () => {
    const view = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
    show(view, [noFloors()])
    expect(view.resourceCounts().geometries).toBeGreaterThan(0)

    view.dispose()

    expect(view.resourceCounts()).toEqual(NO_RESOURCES)
  })
})

describe('a frame drawn with no scene to free', () => {
  it('does nothing before the first update and after dispose', () => {
    const view = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })

    expect(() => view.frameDrawn()).not.toThrow()
    expect(view.resourceCounts()).toEqual(NO_RESOURCES)

    show(view, [inputOf(graphA())])
    view.dispose()

    expect(() => view.frameDrawn()).not.toThrow()
    expect(view.resourceCounts()).toEqual(NO_RESOURCES)
  })
})

describe('what a scene view counts of the materials a floor build makes', () => {
  it('counts the materials of the provider a floor build made', () => {
    const walled = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
    const bare = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })

    show(walled, [inputOf(graphA())])
    show(bare, [inputOf(graphOf([groundFloor()]))])

    expect(walled.resourceCounts().materials).toBeGreaterThan(bare.resourceCounts().materials)
  })

  it('counts everything a replaced provider made until the frame that frees it is drawn', () => {
    const [first, second] = PAINT_HEXES.map(paintOf)
    const view = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
    show(view, [inputOf(graphC(), { paint: first })])
    const held = view.resourceCounts().materials
    const unpainted = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
    show(unpainted, [inputOf(graphC())])
    expect(held).toBeGreaterThan(unpainted.resourceCounts().materials)

    view.update(inputOf(graphC(), { paint: second }))
    const waiting = view.resourceCounts().materials
    view.frameDrawn()

    const freed = waiting - view.resourceCounts().materials
    expect(freed).toBeGreaterThan(0)
    expect(freed).toBe(held)
  })
})

describe('what a scene view counts after an edge overlay flip', () => {
  it('counts the objects of the old builds until the frame that frees them is drawn', () => {
    const view = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
    show(view, [inputOf(graphC())])

    view.update(inputOf(graphC(), { edgeOverlay: true }))
    const waiting = view.resourceCounts()
    view.frameDrawn()

    expect(waiting.geometries).toBeGreaterThan(view.resourceCounts().geometries)
  })
})

describe('what a scene view counts of the pattern textures its providers draw', () => {
  const PATTERN_COLORS = [colorFromHex('#4a3b2a'), colorFromHex('#6b5a48')]
  const floorKey = surfaceKey({ kind: 'floor', floorId: GROUND_FLOOR_ID })
  const roomGraph = () =>
    graphOf([groundFloor()], { rooms: [{ ...squareRoomNode(), floorId: GROUND_FLOOR_ID }] })
  const viewPainted = (treatment: ReturnType<typeof solidTreatment>) => {
    const view = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
    show(view, [inputOf(roomGraph(), { paint: { [floorKey]: treatment } })])
    return view
  }
  const solid = () => solidTreatment(PATTERN_COLORS[0]!, 'matte')
  const plank = () => patternTreatment('plank', 150, PATTERN_COLORS)

  it('counts the one texture a registered pattern floor draws and none for solid paint', () => {
    const solidView = viewPainted(solid())
    const patterned = viewPainted(plank())

    expect(patterned.resourceCounts().textures - solidView.resourceCounts().textures).toBe(1)
  })

  const texturesIn = (view: SceneView): THREE.Texture[] => {
    const found = new Set<THREE.Texture>()
    view.root.traverse((object) => {
      const materials = (object as THREE.Mesh).material
      for (const material of [materials].flat()) {
        const map = (material as THREE.MeshStandardMaterial | undefined)?.map
        if (map) found.add(map)
      }
    })
    return [...found]
  }
  const countDisposals = (textures: THREE.Texture[]) => {
    const counts = new Map<THREE.Texture, number>()
    for (const texture of textures) {
      counts.set(texture, 0)
      texture.addEventListener('dispose', () => counts.set(texture, (counts.get(texture) ?? 0) + 1))
    }
    return textures.map((texture) => () => counts.get(texture))
  }

  it('counts nothing after the view is disposed and frees the pattern texture once', () => {
    const view = viewPainted(plank())
    expect(view.resourceCounts().textures).toBeGreaterThan(0)
    const textures = texturesIn(view)
    expect(textures).toHaveLength(1)
    const [disposalsOfPattern] = countDisposals(textures)

    view.dispose()

    expect(view.resourceCounts()).toEqual(NO_RESOURCES)
    expect(disposalsOfPattern!()).toBe(1)
  })

  it('counts the pattern texture of a replaced floor build until the frame that frees it', () => {
    const view = viewPainted(plank())
    const [disposalsOfPattern] = countDisposals(texturesIn(view))
    const held = view.resourceCounts().textures
    expect(held).toBeGreaterThan(0)

    view.update(inputOf(roomGraph(), { paint: { [floorKey]: solid() } }))

    expect(view.resourceCounts().textures).toBe(held)
    expect(disposalsOfPattern!()).toBe(0)

    view.frameDrawn()

    expect(view.resourceCounts().textures).toBe(0)
    expect(disposalsOfPattern!()).toBe(1)
  })
})

describe('what the resource count takes from a provider for its held textures', () => {
  it('counts a held texture the providers list once, though a tree material also carries it', () => {
    const texture = new THREE.Texture()
    markCacheHeld(texture)
    const material = new THREE.MeshBasicMaterial({ map: texture })
    const tree = new THREE.Mesh(box(), material)

    const counts = countSceneResources({
      objects: [tree],
      materials: [material],
      textures: [texture],
    })

    expect(counts.textures).toBe(1)
  })
})
