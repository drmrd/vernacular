import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { createSceneGraphDeriver, scopeSceneGraph, type Project, type SceneGraph } from '../../core'
import {
  BUILTIN_ELEMENT_BUILDERS,
  createElementBuilderRegistry,
  createSceneView,
  pickScene,
  furnitureBuilder,
  openingBuilder,
  roomBuilder,
  wallBuilder,
} from '../../engine'
import { meshesOf } from '../../engine/scene/opening-motion-test-support'
import { sameRefs } from '../../engine/scene-view/same-refs'
import { floorGroupOf } from '../../engine/scene-view/scene-view-test-support'
import { expectSameScene } from '../../engine/testing'
import { sceneGraphForBuilding } from '../../bridge/react/view-scene-graph'
import { HARNESS_FIXTURES } from '../../bridge/react/harness-fixtures'
import {
  BASEMENT_ID,
  GROUND_ID,
  UPPER_ELEVATION_MM,
  UPPER_ID,
  basementProject,
  graphOfProject,
  holds,
  houseProject,
  objectsOfKind,
  objectsOtherThan,
  shownView,
  showOn,
  withLongerGroundWall,
  withRoof,
  withSteeperRoof,
  worldHeightsOf,
} from './roof-and-chimney-in-the-scene-test-support'

const PRECISION = 5
const SHELL = HARNESS_FIXTURES.shell
const STANDOFF_MM = 3000

function newView() {
  return createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
}

describe('a roof and a chimney stack in the scene view', () => {
  const view = shownView(graphOfProject(houseProject()))

  it('puts the roof in the group of the upper floor', () => {
    const [roof] = objectsOfKind(view.root, 'roof')

    expect(roof).toBeDefined()
    expect(holds(floorGroupOf(view.root, UPPER_ID), roof!)).toBe(true)
    expect(holds(floorGroupOf(view.root, GROUND_ID), roof!)).toBe(false)
  })

  it('puts each chimney segment in the group of the floor it stands on', () => {
    const [lower, upper] = objectsOfKind(view.root, 'chimney')

    expect(objectsOfKind(view.root, 'chimney')).toHaveLength(2)
    expect(holds(floorGroupOf(view.root, GROUND_ID), lower!)).toBe(true)
    expect(holds(floorGroupOf(view.root, UPPER_ID), upper!)).toBe(true)
  })

  it('ends the lower chimney segment where the upper one begins in world space', () => {
    const [lower, upper] = objectsOfKind(view.root, 'chimney')

    const lowerHeights = worldHeightsOf(view.root, lower!)
    const upperHeights = worldHeightsOf(view.root, upper!)

    expect(lowerHeights.top).toBeCloseTo(UPPER_ELEVATION_MM, PRECISION)
    expect(upperHeights.bottom).toBeCloseTo(lowerHeights.top, PRECISION)
  })

  it('gives the one reference of the stack for a pick on either of its segments', () => {
    view.root.updateMatrixWorld(true)
    const segments = objectsOfKind(view.root, 'chimney')

    const picked = segments.map((segment) => {
      const middle = new THREE.Box3().setFromObject(segment).getCenter(new THREE.Vector3())
      const eye = middle.clone().add(new THREE.Vector3(STANDOFF_MM, 0, 0))
      return pickScene(new THREE.Raycaster(eye, new THREE.Vector3(-1, 0, 0)), segment).element
    })

    expect(segments).toHaveLength(2)
    expect(picked).toEqual([
      { kind: 'chimney', id: 'stack' },
      { kind: 'chimney', id: 'stack' },
    ])
  })

  it('casts and receives shadows on every roof and chimney mesh', () => {
    const meshes = [
      ...objectsOfKind(view.root, 'roof'),
      ...objectsOfKind(view.root, 'chimney'),
    ].flatMap(meshesOf)

    expect(meshes.length).toBeGreaterThan(0)
    expect(meshes.every((mesh) => mesh.castShadow && mesh.receiveShadow)).toBe(true)
  })
})

describe('the scene scoped or hidden by floor', () => {
  it('holds the chimney segment of the lower floor and no roof when scoped to that floor', () => {
    const graph = graphOfProject(houseProject())
    const lowerOnly = scopeSceneGraph(graph, (floorId) => floorId === GROUND_ID)

    const scoped = shownView(lowerOnly)

    const segments = objectsOfKind(scoped.root, 'chimney')
    expect(segments).toHaveLength(1)
    expect(holds(floorGroupOf(scoped.root, GROUND_ID), segments[0]!)).toBe(true)
    expect(objectsOfKind(scoped.root, 'roof')).toHaveLength(0)
  })

  describe('with a basement that carries a roof and the start of a stack', () => {
    const graph: SceneGraph = graphOfProject(basementProject())

    it('builds the roof and the basement segment while the underground floors are shown', () => {
      const shown = shownView(sceneGraphForBuilding(graph, { includeUnderground: true }))

      expect(objectsOfKind(floorGroupOf(shown.root, BASEMENT_ID), 'roof')).toHaveLength(1)
      expect(objectsOfKind(floorGroupOf(shown.root, BASEMENT_ID), 'chimney')).toHaveLength(1)
    })

    it('builds no roof and no segment of the hidden basement', () => {
      const hidden = shownView(sceneGraphForBuilding(graph, { includeUnderground: false }))

      expect(hidden.root.getObjectByName(`floor:${BASEMENT_ID}`)).toBeUndefined()
      expect(objectsOfKind(hidden.root, 'roof')).toHaveLength(0)
      expect(objectsOfKind(hidden.root, 'chimney')).toHaveLength(1)
    })
  })
})

describe('an edit of a house with a roof and a stack', () => {
  const derive = () => createSceneGraphDeriver().derive

  function shownBefore(project: Project) {
    const deriveGraph = derive()
    const view = newView()
    showOn(view, deriveGraph(project))
    return { view, deriveGraph }
  }

  it('rebuilds no roof group and no chimney group on a wall edit', () => {
    const before = houseProject()
    const { view, deriveGraph } = shownBefore(before)
    const roof = objectsOfKind(view.root, 'roof')
    const stack = objectsOfKind(view.root, 'chimney')
    const walls = objectsOfKind(view.root, 'wall')

    showOn(view, deriveGraph(withLongerGroundWall(before)))

    expect(roof).toHaveLength(1)
    expect(stack).toHaveLength(2)
    expect(sameRefs(objectsOfKind(view.root, 'wall'), walls)).toBe(false)
    expect(sameRefs(objectsOfKind(view.root, 'roof'), roof)).toBe(true)
    expect(sameRefs(objectsOfKind(view.root, 'chimney'), stack)).toBe(true)
  })

  it('rebuilds the roof and the chimney segments and nothing else on a pitch edit', () => {
    const before = houseProject()
    const { view, deriveGraph } = shownBefore(before)
    const roof = objectsOfKind(view.root, 'roof')
    const stack = objectsOfKind(view.root, 'chimney')
    const others = objectsOtherThan(view.root, ['roof', 'chimney'])

    showOn(view, deriveGraph(withSteeperRoof(before)))

    expect(roof).toHaveLength(1)
    expect(stack).toHaveLength(2)
    expect(objectsOfKind(view.root, 'roof').some((object) => roof.includes(object))).toBe(false)
    expect(objectsOfKind(view.root, 'chimney').some((object) => stack.includes(object))).toBe(false)
    expect(sameRefs(objectsOtherThan(view.root, ['roof', 'chimney']), others)).toBe(true)
  })
})

describe('a scene with no roof and no stack', () => {
  it('is the scene the four first builders built', () => {
    const fourBuilders = createElementBuilderRegistry([
      wallBuilder,
      roomBuilder,
      openingBuilder,
      furnitureBuilder,
    ])
    const reference = createSceneView({ builders: fourBuilders })
    showOn(reference, SHELL)
    const view = newView()
    showOn(view, SHELL)

    expectSameScene(view.root, reference.root)
  })

  it('frees the roof geometry on removal and keeps the floor materials bounded', () => {
    const bare = houseProject({ roof: false, stack: false })
    const { derive: deriveGraph } = createSceneGraphDeriver()
    const view = newView()
    showOn(view, deriveGraph(bare))
    const first = view.resourceCounts()

    showOn(view, deriveGraph(withRoof(bare)))
    const withTheRoof = view.resourceCounts()
    showOn(view, deriveGraph(bare))
    const afterRemoval = view.resourceCounts()
    showOn(view, deriveGraph(withRoof(bare)))
    showOn(view, deriveGraph(bare))
    const afterSecondRemoval = view.resourceCounts()
    view.update({ graph: deriveGraph(bare), paint: {}, edgeOverlay: false, showRoof: true })
    view.frameDrawn()

    expect(withTheRoof.geometries).toBeGreaterThan(first.geometries)
    expect(afterRemoval.geometries).toBe(first.geometries)
    expect(afterRemoval.textures).toBe(first.textures)
    expect(afterRemoval.materials).toBeLessThanOrEqual(withTheRoof.materials)
    expect(afterSecondRemoval).toEqual(afterRemoval)
    expect(view.resourceCounts()).toEqual(first)
  })
})
