import * as THREE from 'three'
import { describe, expect, it, vi } from 'vitest'

import {
  CHIMNEY_KIND_ID,
  ROOF_KIND_ID,
  createChimney,
  createEmptyProject,
  createFloor,
  createSceneGraphDeriver,
  createWall,
  deriveSceneGraph,
  roomSurfaceRef,
  sceneGraphForFloor,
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
import { builtObjects, floorGroupOf, floorGroups } from './scene-view-test-support'

const GROUND_ID = 'ground'
const ROOF_LENGTH_MM = 10000
const ROOF_WIDTH_MM = 6000
const STACK_POSITION = { x: 8500, y: 1000 }
const PICK_PLACE = { x: 2000, y: 3000 }
const PICK_HEIGHT_MM = 9000
const CAMERA_FAR_MM = 30000

const UPPER_ID = 'upper'
const UPPER_ELEVATION_MM = 2700
const THICK_WALL_MM = 300
const STEEP_PITCH = 1

interface HouseEdits {
  pitch?: number
}

/**
 * A closed 10 m by 6 m room on one floor, under a hip roof, with a stack beside the pick place,
 * and an empty floor above it.
 */
function roofedHouse(edits: HouseEdits = {}): Project {
  const corners = [
    { x: 0, y: 0 },
    { x: ROOF_LENGTH_MM, y: 0 },
    { x: ROOF_LENGTH_MM, y: ROOF_WIDTH_MM },
    { x: 0, y: ROOF_WIDTH_MM },
  ]
  const walls = corners.map((corner, index) =>
    createWall(corner, corners[(index + 1) % corners.length]!, {
      id: `w${index}`,
    }),
  )
  const roof = sampleRoof({}, edits.pitch === undefined ? {} : { pitch: edits.pitch })
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  return {
    ...project,
    floors: [
      { ...createFloor(GROUND_ID, { id: GROUND_ID, elevation: 0, walls }), roofs: [roof] },
      createFloor(UPPER_ID, { id: UPPER_ID, elevation: UPPER_ELEVATION_MM }),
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

    expect(pickStraightDown(view).element).toMatchObject({ kind: 'room' })
    expect(pickStraightDown(view).surface).toEqual(
      roomSurfaceRef('room-floor', HOUSE_GRAPH.rooms[0]!),
    )
    expect(pickStraightDown(shownView(true)).element).toEqual({ kind: 'roof', id: 'roof-sample' })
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

/** Whether `object` hangs, at any depth, under `ancestor`. */
function isUnder(object: THREE.Object3D, ancestor: THREE.Object3D): boolean {
  return object.parent !== null && (object.parent === ancestor || isUnder(object.parent, ancestor))
}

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

function expectRoofUnderGroundGroup(view: SceneView): THREE.Object3D {
  const roofs = ofKind(view, ROOF_KIND_ID)
  expect(roofs).toHaveLength(1)
  expect(isUnder(roofs[0]!, view.root)).toBe(true)
  expect(isUnder(roofs[0]!, floorGroupOf(view.root, GROUND_ID))).toBe(true)
  return roofs[0]!
}

describe('a roof hidden across scope changes and edits', () => {
  it('comes back under its floor group, unbuilt again, after a round trip through a floor scope', () => {
    const { view, build } = countingRoofView()
    const building = deriveSceneGraph(roofedHouse())
    view.update({ graph: building, edgeOverlay: false, showRoof: false })
    view.frameDrawn()

    view.update({
      graph: { ...sceneGraphForFloor(building, GROUND_ID), framedFloorId: GROUND_ID },
      edgeOverlay: false,
      showRoof: false,
    })
    view.frameDrawn()
    view.update({ graph: building, edgeOverlay: false, showRoof: true })
    view.frameDrawn()

    expectRoofUnderGroundGroup(view)
    expect(build).toHaveBeenCalledTimes(1)
  })

  /** Shows the house, hides the roof, edits the house while it is hidden, then shows the roof. */
  function editWhileHidden(edit: (house: Project) => Project) {
    const { view, build } = countingRoofView()
    const deriveGraph = createSceneGraphDeriver()
    const house = roofedHouse()
    const update = (project: Project, showRoof: boolean) => {
      view.update({ graph: deriveGraph(project), edgeOverlay: false, showRoof })
      view.frameDrawn()
    }
    update(house, true)
    const [before] = ofKind(view, ROOF_KIND_ID)
    const builds = build.mock.calls.length
    update(house, false)
    const edited = edit(house)

    update(edited, false)
    update(edited, true)

    return { view, build, builds, before, roof: expectRoofUnderGroundGroup(view) }
  }

  /** The house with its first ground wall thickened, and the roof object left as it was. */
  function withThickWall(house: Project): Project {
    return {
      ...house,
      floors: house.floors.map((floor) =>
        floor.id === GROUND_ID
          ? {
              ...floor,
              walls: floor.walls.map((wall, index) =>
                index === 0 ? { ...wall, thickness: THICK_WALL_MM } : wall,
              ),
            }
          : floor,
      ),
    }
  }

  function expectNoStaleFloorGroup(view: SceneView): void {
    const names = floorGroups(view.root).map((group) => group.name)
    expect(names).toHaveLength(2)
    expect(new Set(names).size).toBe(2)
  }

  it('keeps the hidden roof through a wall edit made while it is hidden', () => {
    const { view, build, builds, before, roof } = editWhileHidden(withThickWall)

    expect(roof).toBe(before)
    expect(build).toHaveBeenCalledTimes(builds)
    expectNoStaleFloorGroup(view)
  })

  it('shows the rebuilt roof, not the old one, after a pitch change made while it is hidden', () => {
    const { view, build, before, roof } = editWhileHidden(() => roofedHouse({ pitch: STEEP_PITCH }))

    expect(roof).not.toBe(before)
    expect(roof).toBe(build.mock.results.at(-1)?.value)
    expect(isUnder(before!, view.root)).toBe(false)
    expectNoStaleFloorGroup(view)
  })
})
