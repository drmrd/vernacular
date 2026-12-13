import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import {
  createSceneGraphDeriver,
  deriveSceneGraph,
  scopeSceneGraph,
  sceneGraphHasGeometry,
  type PorchSceneNode,
  type Project,
} from '../../core'
import { SAMPLE_PORCH_CONTEXT } from '../../core/porch/porch-samples-test-support'
import {
  BUILTIN_ELEMENT_BUILDERS,
  createElementBuilderRegistry,
  createSceneView,
  pickScene,
} from '../../engine'
import { meshesOf } from '../../engine/scene/opening-motion-test-support'
import { worldAt } from '../../engine/scene/wall-winding-test-support'
import { sameRefs } from '../../engine/scene-view/same-refs'
import { floorGroupOf } from '../../engine/scene-view/scene-view-test-support'
import { expectSameScene } from '../../engine/testing'
import { HARNESS_FIXTURES } from '../../bridge/react/harness-fixtures'
import {
  GROUND_ID,
  UPPER_ELEVATION_MM,
  UPPER_ID,
  UPPER_PORCH_ID,
  houseWithPorch,
  porchOnlyProject,
  withDeeperDeckDrop,
  withLongerGroundWall,
  withLoweredGrade,
  withUpperPorch,
  withoutPorch,
} from './porch-in-the-scene-test-support'
import {
  holds,
  objectsOfKind,
  objectsOtherThan,
  shownView,
  showOn,
  worldHeightsOf,
} from './roof-and-chimney-in-the-scene-test-support'

const PRECISION = 5
const DECK_MESH_COUNT = 2
const DECK_PLACE = { x: 3000, y: 1200 }
const EYE_HEIGHT_MM = 6000

function newView() {
  return createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
}

function porchNodesOf(project: Project): PorchSceneNode[] {
  return deriveSceneGraph(project).elements.porch as PorchSceneNode[]
}

describe('a porch in the scene view', () => {
  const view = shownView(deriveSceneGraph(houseWithPorch()))

  it('puts the porch in the group of the floor it stands on', () => {
    const [porch] = objectsOfKind(view.root, 'porch')

    expect(objectsOfKind(view.root, 'porch')).toHaveLength(1)
    expect(holds(floorGroupOf(view.root, GROUND_ID), porch!)).toBe(true)
    expect(holds(floorGroupOf(view.root, UPPER_ID), porch!)).toBe(false)
  })

  it('draws each apron down to the grade in world space', () => {
    const [porch] = objectsOfKind(view.root, 'porch')
    const [deck] = porch!.children
    const aprons = meshesOf(deck!).slice(DECK_MESH_COUNT)

    const lowest = Math.min(...aprons.map((apron) => worldHeightsOf(view.root, apron).bottom))

    expect(aprons.length).toBeGreaterThan(0)
    expect(lowest).toBeCloseTo(SAMPLE_PORCH_CONTEXT.gradeElevation, PRECISION)
  })

  it('gives the reference of the porch and the surface of its deck for a pick on the deck', () => {
    const open = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
    open.update({
      graph: deriveSceneGraph(houseWithPorch()),
      edgeOverlay: false,
      showRoof: false,
    })
    open.frameDrawn()
    open.root.updateMatrixWorld(true)
    const down = new THREE.Raycaster(
      worldAt(DECK_PLACE, EYE_HEIGHT_MM),
      new THREE.Vector3(0, -1, 0),
    )

    expect(pickScene(down, open.root)).toEqual({
      element: { kind: 'porch', id: 'porch-sample' },
      surface: { kind: 'porch-floor', porchId: 'porch-sample' },
    })
  })

  it('casts and receives shadows on every porch mesh', () => {
    const meshes = objectsOfKind(view.root, 'porch').flatMap(meshesOf)

    expect(meshes.length).toBeGreaterThan(0)
    expect(meshes.every((mesh) => mesh.castShadow && mesh.receiveShadow)).toBe(true)
  })
})

describe('the scene scoped by floor', () => {
  const graph = deriveSceneGraph(houseWithPorch())

  it('holds no porch when scoped to the upper floor', () => {
    const scoped = shownView(scopeSceneGraph(graph, (floorId) => floorId === UPPER_ID))

    expect(objectsOfKind(scoped.root, 'porch')).toHaveLength(0)
  })

  it('holds the porch when scoped to the lower floor', () => {
    const scoped = shownView(scopeSceneGraph(graph, (floorId) => floorId === GROUND_ID))

    expect(objectsOfKind(scoped.root, 'porch')).toHaveLength(1)
  })
})

describe('an edit of a house with two porches', () => {
  function shownBefore(project: Project) {
    const deriveGraph = createSceneGraphDeriver()
    const view = newView()
    showOn(view, deriveGraph(project))
    return { view, deriveGraph }
  }

  const before = withUpperPorch(houseWithPorch())
  const lowerPorchOf = (view: ReturnType<typeof newView>) =>
    objectsOfKind(floorGroupOf(view.root, GROUND_ID), 'porch')

  it('rebuilds no porch group on a wall edit', () => {
    const { view, deriveGraph } = shownBefore(before)
    const porches = objectsOfKind(view.root, 'porch')
    const walls = objectsOfKind(view.root, 'wall')

    showOn(view, deriveGraph(withLongerGroundWall(before)))

    expect(porches).toHaveLength(2)
    expect(sameRefs(objectsOfKind(view.root, 'wall'), walls)).toBe(false)
    expect(sameRefs(objectsOfKind(view.root, 'porch'), porches)).toBe(true)
  })

  it('rebuilds that porch and no other element on a deck drop edit', () => {
    const { view, deriveGraph } = shownBefore(before)
    const lower = lowerPorchOf(view)
    const others = objectsOtherThan(view.root, ['porch'])
    const upper = objectsOfKind(floorGroupOf(view.root, UPPER_ID), 'porch')

    showOn(view, deriveGraph(withDeeperDeckDrop(before)))

    expect(lower).toHaveLength(1)
    expect(lowerPorchOf(view)).toHaveLength(1)
    expect(lowerPorchOf(view)[0]).not.toBe(lower[0])
    expect(sameRefs(objectsOfKind(floorGroupOf(view.root, UPPER_ID), 'porch'), upper)).toBe(true)
    expect(sameRefs(objectsOtherThan(view.root, ['porch']), others)).toBe(true)
  })

  it('rebuilds the porch on a site grade edit', () => {
    const { view, deriveGraph } = shownBefore(before)
    const porches = objectsOfKind(view.root, 'porch')

    showOn(view, deriveGraph(withLoweredGrade(before)))

    expect(porches).toHaveLength(2)
    expect(objectsOfKind(view.root, 'porch')).toHaveLength(2)
    expect(objectsOfKind(view.root, 'porch').some((object) => porches.includes(object))).toBe(false)
  })

  it('names each porch by its element reference', () => {
    const { view } = shownBefore(before)

    const ids = objectsOfKind(view.root, 'porch').map((object) => object.userData.element.id)

    expect(ids).toEqual(['porch-sample', UPPER_PORCH_ID])
  })
})

describe('a project with a porch only', () => {
  it('has scene geometry from the porch alone', () => {
    expect(sceneGraphHasGeometry(deriveSceneGraph(porchOnlyProject()))).toBe(true)
  })

  it('reaches the floor elevation plus the top of the porch when the plate is above the walls', () => {
    const project = porchOnlyProject(UPPER_ELEVATION_MM)
    const [node] = porchNodesOf(project)
    const view = shownView(deriveSceneGraph(project))

    expect(node!.top).toBeGreaterThan(SAMPLE_PORCH_CONTEXT.floor.defaultCeilingHeight)
    expect(view.extent.buildingTopWorld).toBe(UPPER_ELEVATION_MM + node!.top)
  })
})

describe('a scene with no porch', () => {
  const withoutPorchBuilders = createElementBuilderRegistry(
    BUILTIN_ELEMENT_BUILDERS.builders.filter((builder) => builder.kind !== 'porch'),
  )
  const porchFree = Object.entries(HARNESS_FIXTURES).filter(
    ([, graph]) => (graph.elements.porch ?? []).length === 0,
  )

  it.each(porchFree)(
    'is the scene the builders before the porch built in porch-free fixture %s',
    (_key, graph) => {
      const reference = createSceneView({ builders: withoutPorchBuilders })
      showOn(reference, graph)
      const view = newView()
      showOn(view, graph)

      expectSameScene(view.root, reference.root)
    },
  )

  it('frees the porch geometry on removal and returns to the first resource counts', () => {
    const bare = withoutPorch(houseWithPorch())
    const deriveGraph = createSceneGraphDeriver()
    const view = newView()
    showOn(view, deriveGraph(bare))
    const first = view.resourceCounts()

    showOn(view, deriveGraph(houseWithPorch()))
    const withThePorch = view.resourceCounts()
    showOn(view, deriveGraph(bare))
    const afterRemoval = view.resourceCounts()
    showOn(view, deriveGraph(houseWithPorch()))
    showOn(view, deriveGraph(bare))
    const afterSecondRemoval = view.resourceCounts()
    view.update({ graph: deriveGraph(bare), paint: {}, edgeOverlay: false, showRoof: true })
    view.frameDrawn()

    expect(withThePorch.geometries).toBeGreaterThan(first.geometries)
    expect(afterRemoval.geometries).toBe(first.geometries)
    expect(afterRemoval.textures).toBe(first.textures)
    expect(afterRemoval.materials).toBeLessThanOrEqual(withThePorch.materials)
    expect(afterSecondRemoval).toEqual(afterRemoval)
    expect(view.resourceCounts()).toEqual(first)
  })
})
