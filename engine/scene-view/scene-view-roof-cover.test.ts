import * as THREE from 'three'
import { afterEach, describe, expect, it } from 'vitest'

import {
  PORCH_KIND_ID,
  createEmptyProject,
  createFloor,
  createWall,
  deriveSceneGraph,
  sceneGraphForFloor,
  type Porch,
  type Project,
  type SceneGraph,
} from '../../core'
import { samplePorch } from '../../core/porch/porch-samples-test-support'
import { meshesOf } from '../scene/opening-motion-test-support'
import { worldAt } from '../scene/wall-winding-test-support'
import { BUILTIN_ELEMENT_BUILDERS } from './builtin-builders'
import { ROOF_COVER } from './element-builder'
import { createSceneView, type SceneView } from './scene-view'
import { geometriesIn } from './scene-view-resources-test-support'
import {
  GROUND_FLOOR_ID,
  builtObjectFor,
  builtObjects,
  floorNode,
  graphOf,
  inputOf,
  markerBuilder,
  markerNode,
  viewWith,
} from './scene-view-test-support'

const COVER_GROUP_INDEX = 4
const PORCH_PART_GROUP_COUNT = 4
const PICK_PLACE = { x: 3000, y: 1200 }
const PICK_HEIGHT_MM = 6000
const CAMERA_FAR_MM = 30000
const PIECE_MM = 100
const GRADE_BELOW_DECK_MM = -1200

function porchGraph(): SceneGraph {
  const project: Project = {
    ...createEmptyProject({
      name: 'Porch',
      units: 'metric',
      period: 'victorian',
      appVersion: '0.1.0',
    }),
    floors: [
      { ...createFloor('Ground', { id: GROUND_FLOOR_ID, elevation: 0 }), porches: [samplePorch()] },
    ],
  }
  return { ...deriveSceneGraph(project), gradeElevation: GRADE_BELOW_DECK_MM }
}

const PORCH_GRAPH = porchGraph()

const porchViews: SceneView[] = []

afterEach(() => {
  porchViews.splice(0).forEach((view) => view.dispose())
})

function porchView(showRoof: boolean): SceneView {
  const view = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
  porchViews.push(view)
  showPorchRoof(view, showRoof)
  return view
}

function showPorchRoof(view: SceneView, showRoof: boolean): void {
  view.update({ graph: PORCH_GRAPH, edgeOverlay: false, showRoof })
  view.frameDrawn()
}

function onlyPorch(view: SceneView): THREE.Object3D {
  const porches = builtObjects(view.root).filter(
    (object) => object.userData.element.kind === PORCH_KIND_ID,
  )
  expect(porches).toHaveLength(1)
  return porches[0]!
}

describe('a porch with the roof hidden', () => {
  it('mounts no plane, gable end, soffit, fascia, or ceiling, and keeps the rest of the porch', () => {
    const shown = onlyPorch(porchView(true))
    const hidden = onlyPorch(porchView(false))
    const cover = shown.children[COVER_GROUP_INDEX]!

    expect(meshesOf(cover).length).toBeGreaterThan(0)
    expect(hidden.children).toHaveLength(PORCH_PART_GROUP_COUNT)
    expect(hidden.children.map((part) => meshesOf(part).length)).toEqual(
      shown.children.slice(0, PORCH_PART_GROUP_COUNT).map((part) => meshesOf(part).length),
    )
    expect(meshesOf(hidden)).toHaveLength(meshesOf(shown).length - meshesOf(cover).length)
  })

  it('takes the cover away from a view that showed it', () => {
    const view = porchView(true)
    const porch = onlyPorch(view)
    const cover = porch.children[COVER_GROUP_INDEX]!

    showPorchRoof(view, false)

    expect(onlyPorch(view)).toBe(porch)
    expect(cover.parent).toBeNull()
    expect(porch.children).toHaveLength(PORCH_PART_GROUP_COUNT)
  })

  it('lets a pick straight down through the place of the roof hit the deck top', () => {
    const pickDown = (view: SceneView) => {
      const camera = new THREE.PerspectiveCamera(60, 1, 1, CAMERA_FAR_MM)
      camera.position.copy(worldAt(PICK_PLACE, PICK_HEIGHT_MM))
      camera.lookAt(worldAt(PICK_PLACE, 0))
      camera.updateMatrixWorld(true)
      view.root.updateMatrixWorld(true)
      return view.pick({ raycaster: new THREE.Raycaster(), camera, ndc: { x: 0, y: 0 } })
    }

    const hidden = pickDown(porchView(false))

    expect(hidden.element).toEqual({ kind: 'porch', id: 'porch-sample' })
    expect(hidden.surface).toEqual({ kind: 'porch-floor', porchId: 'porch-sample' })
    expect(pickDown(porchView(true)).surface).not.toEqual(hidden.surface)
  })

  it('leaves the building top where the roof put it', () => {
    const view = porchView(true)
    const shownTop = view.extent.buildingTopWorld

    showPorchRoof(view, false)

    expect(shownTop).toBeDefined()
    expect(view.extent.buildingTopWorld).toBe(shownTop)
  })
})

describe('turning the roof of a porch back on', () => {
  it('mounts the same cover under the same porch object, in the same place', () => {
    const view = porchView(true)
    const porch = onlyPorch(view)
    const parts = [...porch.children]

    showPorchRoof(view, false)
    showPorchRoof(view, true)

    expect(onlyPorch(view)).toBe(porch)
    expect(porch.children).toEqual(parts)
    expect(parts[COVER_GROUP_INDEX]!.parent).toBe(porch)
  })
})

describe('the resources of a hidden porch cover', () => {
  it('count the same as the resources of the cover shown', () => {
    const view = porchView(true)
    const withCover = view.resourceCounts()

    showPorchRoof(view, false)

    expect(withCover.geometries).toBeGreaterThan(0)
    expect(view.resourceCounts()).toEqual(withCover)
  })

  it('are freed when the view is disposed', () => {
    const view = porchView(true)
    const cover = onlyPorch(view).children[COVER_GROUP_INDEX]!
    const freed = new Set<THREE.BufferGeometry>()
    const geometries = [...geometriesIn(cover)]
    geometries.forEach((geometry) =>
      geometry.addEventListener('dispose', () => freed.add(geometry)),
    )
    showPorchRoof(view, false)

    view.dispose()

    expect(geometries.length).toBeGreaterThan(0)
    expect(freed).toEqual(new Set(geometries))
  })
})

const ROOM_SIDE_MM = 6000

/** A closed room on the ground floor, framed as the one-floor view frames it, with or without a porch. */
function roomTop(options: { porch: Porch | false; showRoof: boolean }): number | undefined {
  const corners = [
    { x: 0, y: 0 },
    { x: ROOM_SIDE_MM, y: 0 },
    { x: ROOM_SIDE_MM, y: ROOM_SIDE_MM },
    { x: 0, y: ROOM_SIDE_MM },
  ]
  const walls = corners.map((corner, index) =>
    createWall(corner, corners[(index + 1) % corners.length]!, { id: `w${index}` }),
  )
  const ground = createFloor('Ground', { id: GROUND_FLOOR_ID, elevation: 0, walls })
  const project: Project = {
    ...createEmptyProject({
      name: 'Room',
      units: 'metric',
      period: 'victorian',
      appVersion: '0.1.0',
    }),
    floors: [options.porch ? { ...ground, porches: [options.porch] } : ground],
  }
  const view = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
  view.update({
    graph: {
      ...sceneGraphForFloor(deriveSceneGraph(project), GROUND_FLOOR_ID),
      framedFloorId: GROUND_FLOOR_ID,
      gradeElevation: GRADE_BELOW_DECK_MM,
    },
    edgeOverlay: false,
    showRoof: options.showRoof,
  })
  const top = view.extent.buildingTopWorld
  view.dispose()
  return top
}

function withoutCover(porch: Porch): Porch {
  const open = { ...porch }
  delete open.roof
  return open
}

describe('the building top of a house with a porch whose cover rises above every other part', () => {
  it('leaves the porch cover out while the roofs are hidden, as it leaves a house roof out', () => {
    const openPorch = withoutCover(samplePorch())
    const roofsHidden = roomTop({ porch: openPorch, showRoof: false })

    expect(roomTop({ porch: samplePorch(), showRoof: false })).toBe(roofsHidden)
    expect(roofsHidden).toBeLessThan(roomTop({ porch: samplePorch(), showRoof: true })!)
  })

  it('reaches up to the porch cover while the roofs are shown', () => {
    expect(roomTop({ porch: samplePorch(), showRoof: true })).toBeGreaterThan(
      roomTop({ porch: false, showRoof: true })!,
    )
  })
})

const marker = { kind: 'marker', id: 'm1' }
const pieceMesh = () =>
  new THREE.Mesh(new THREE.BoxGeometry(PIECE_MM, PIECE_MM, PIECE_MM), new THREE.MeshBasicMaterial())

function markedView(make: () => THREE.Object3D) {
  const { build, builder } = markerBuilder(make)
  const view = viewWith(builder)
  const graph = graphOf([floorNode(GROUND_FLOOR_ID, 0)], {
    elements: { marker: [markerNode('m1')] },
  })
  const show = (showRoof: boolean) => {
    view.update(inputOf(graph, { showRoof }))
    view.frameDrawn()
  }
  return { view, build, show }
}

describe('an object tagged as a roof cover by a builder the view does not know', () => {
  function bodyWithCover(): THREE.Object3D {
    const body = new THREE.Group().add(pieceMesh())
    const cover = pieceMesh()
    cover.userData[ROOF_COVER] = true
    return body.add(cover)
  }

  it('is detached while the roof is hidden, and the rest of the object stays', () => {
    const { view, show } = markedView(bodyWithCover)

    show(false)

    expect(builtObjectFor(view.root, marker)?.children).toHaveLength(1)
  })

  it('comes back under the same parent without a build', () => {
    const { view, build, show } = markedView(bodyWithCover)
    show(true)
    const body = builtObjectFor(view.root, marker)!
    const parts = [...body.children]

    show(false)
    show(true)

    expect(parts).toHaveLength(2)
    expect(body.children).toEqual(parts)
    expect(build).toHaveBeenCalledTimes(1)
  })

  it('takes the whole object away when the object itself is the cover', () => {
    const { view, show } = markedView(() => {
      const cover = pieceMesh()
      cover.userData[ROOF_COVER] = true
      return cover
    })

    show(true)
    expect(builtObjectFor(view.root, marker)).toBeDefined()
    show(false)

    expect(builtObjectFor(view.root, marker)).toBeUndefined()
  })
})
