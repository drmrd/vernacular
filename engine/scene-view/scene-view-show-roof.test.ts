import * as THREE from 'three'
import { describe, expect, it, vi } from 'vitest'

import {
  CHIMNEY_KIND_ID,
  ROOF_KIND_ID,
  createChimney,
  createEmptyProject,
  createFloor,
  createWall,
  deriveSceneGraph,
  type Project,
  type RoofSceneNode,
} from '../../core'
import { sampleRoof } from '../../core/roof/roof-samples-test-support'
import { worldAt } from '../scene/wall-winding-test-support'
import { BUILTIN_ELEMENT_BUILDERS } from './builtin-builders'
import { createElementBuilderRegistry } from './element-builder-registry'
import { perNodeBuilder } from './per-node-builder'
import { createSceneView, type SceneView } from './scene-view'
import { geometriesIn } from './scene-view-resources-test-support'
import { builtObjects } from './scene-view-test-support'

const GROUND_ID = 'ground'
const ROOF_LENGTH_MM = 10000
const ROOF_WIDTH_MM = 6000
const STACK_POSITION = { x: 8500, y: 1000 }
const PICK_PLACE = { x: 2000, y: 3000 }
const PICK_HEIGHT_MM = 9000
const CAMERA_FAR_MM = 30000

/** A closed 10 m by 6 m room on one floor, under a hip roof, with a stack beside the pick place. */
function roofedHouse(): Project {
  const corners = [
    { x: 0, y: 0 },
    { x: ROOF_LENGTH_MM, y: 0 },
    { x: ROOF_LENGTH_MM, y: ROOF_WIDTH_MM },
    { x: 0, y: ROOF_WIDTH_MM },
  ]
  const walls = corners.map((corner, index) =>
    createWall(corner, corners[(index + 1) % corners.length]!, { id: `w${index}` }),
  )
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  return {
    ...project,
    floors: [
      { ...createFloor(GROUND_ID, { id: GROUND_ID, elevation: 0, walls }), roofs: [sampleRoof()] },
    ],
    chimneys: [createChimney({ id: 'stack', position: STACK_POSITION, baseFloorId: GROUND_ID })],
  }
}

const HOUSE_GRAPH = deriveSceneGraph(roofedHouse())

function shownView(showRoof: boolean): SceneView {
  const view = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
  showRoofOn(view, showRoof)
  return view
}

function showRoofOn(view: SceneView, showRoof: boolean): void {
  view.update({ graph: HOUSE_GRAPH, edgeOverlay: false, showRoof })
  view.frameDrawn()
}

const ofKind = (view: SceneView, kind: string) =>
  builtObjects(view.root).filter((object) => object.userData.element.kind === kind)

const otherThanRoofs = (view: SceneView) =>
  builtObjects(view.root).filter((object) => object.userData.element.kind !== ROOF_KIND_ID)

function expectSameObjects(
  actual: readonly THREE.Object3D[],
  expected: readonly THREE.Object3D[],
): void {
  expect(actual).toHaveLength(expected.length)
  actual.forEach((object, index) => expect(object).toBe(expected[index]))
}

/** The pick of a ray that runs straight down through the place the roof covers. */
function pickStraightDown(view: SceneView) {
  const camera = new THREE.PerspectiveCamera(60, 1, 1, CAMERA_FAR_MM)
  camera.position.copy(worldAt(PICK_PLACE, PICK_HEIGHT_MM))
  camera.lookAt(worldAt(PICK_PLACE, 0))
  camera.updateMatrixWorld(true)
  view.root.updateMatrixWorld(true)
  return view.pick({ raycaster: new THREE.Raycaster(), camera, ndc: { x: 0, y: 0 } })
}

describe('a scene view with the roof hidden', () => {
  it('mounts no object of a roof, and keeps the chimney and every other kind', () => {
    const shown = shownView(true)
    const hidden = shownView(false)

    expect(ofKind(shown, ROOF_KIND_ID).length).toBeGreaterThan(0)
    expect(ofKind(hidden, ROOF_KIND_ID)).toHaveLength(0)
    expect(ofKind(hidden, CHIMNEY_KIND_ID).length).toBeGreaterThan(0)
    expect(otherThanRoofs(hidden)).toHaveLength(otherThanRoofs(shown).length)
  })

  it('takes the roof away from a view that showed it, and leaves every other object in place', () => {
    const view = shownView(true)
    const others = otherThanRoofs(view)

    showRoofOn(view, false)

    expect(ofKind(view, ROOF_KIND_ID)).toHaveLength(0)
    expectSameObjects(otherThanRoofs(view), others)
  })

  it('lets a pick straight down through the place of the roof hit the room floor under it', () => {
    const view = shownView(false)

    expect(pickStraightDown(view).entityId).toMatch(/^room:/)
  })

  it('leaves the building top where the roof ridge put it', () => {
    const view = shownView(true)
    const shownTop = view.extent.buildingTopWorld

    showRoofOn(view, false)

    expect(shownTop).toBeDefined()
    expect(view.extent.buildingTopWorld).toBe(shownTop)
  })
})

describe('turning the roof back on', () => {
  function countingRoofView(): { view: SceneView; build: ReturnType<typeof vi.fn> } {
    const build = vi.fn(() => new THREE.Group())
    const roofs = perNodeBuilder<RoofSceneNode>({
      kind: ROOF_KIND_ID,
      build,
      top: (node) => node.top,
    })
    const others = BUILTIN_ELEMENT_BUILDERS.builders.filter(({ kind }) => kind !== ROOF_KIND_ID)
    const builders = createElementBuilderRegistry([...others, roofs])
    return { view: createSceneView({ builders }), build }
  }

  it('mounts the same roof objects without building the roof again', () => {
    const { view, build } = countingRoofView()
    showRoofOn(view, true)
    const roofs = ofKind(view, ROOF_KIND_ID)

    showRoofOn(view, false)
    showRoofOn(view, true)

    expect(roofs.length).toBeGreaterThan(0)
    expectSameObjects(ofKind(view, ROOF_KIND_ID), roofs)
    expect(build).toHaveBeenCalledTimes(roofs.length)
  })
})

describe('the resources of a hidden roof', () => {
  it('count the same as the resources of the roof shown', () => {
    const view = shownView(true)
    const withRoof = view.resourceCounts()

    showRoofOn(view, false)

    expect(withRoof.geometries).toBeGreaterThan(0)
    expect(view.resourceCounts()).toEqual(withRoof)
  })

  it('are freed when the view is disposed', () => {
    const view = shownView(true)
    const [roof] = ofKind(view, ROOF_KIND_ID)
    const freed = new Set<THREE.BufferGeometry>()
    const geometries = [...geometriesIn(roof!)]
    geometries.forEach((geometry) =>
      geometry.addEventListener('dispose', () => freed.add(geometry)),
    )
    showRoofOn(view, false)

    view.dispose()

    expect(geometries.length).toBeGreaterThan(0)
    expect(freed).toEqual(new Set(geometries))
  })
})
