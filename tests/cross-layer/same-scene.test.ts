import { describe, expect, it } from 'vitest'
import { floorIdOf, scopeSceneGraph, sceneGraphOf, type SceneGraph } from '../../core'
import {
  BUILTIN_ELEMENT_BUILDERS,
  buildFramedScene,
  createSceneView,
  type SceneExtent,
} from '../../engine'
import { expectSameMeshes, expectSameScene, Mesh, type Object3D } from '../../engine/testing'
import { HARNESS_FIXTURES } from '../../bridge/react/harness-fixtures'

const fixtureNames = Object.keys(HARNESS_FIXTURES) as (keyof typeof HARNESS_FIXTURES)[]
const MOVE_MM = 50
const RED = 0xff0000

function viewOf(graphs: SceneGraph[], edgeOverlay = false) {
  const view = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
  for (const graph of graphs) {
    view.update({ graph, edgeOverlay, showRoof: true })
    view.frameDrawn()
  }
  return view
}

// The floor build cache reuses a build when the floor node is the same object (ADR-0088), and the
// fixtures share their node objects. Fresh node objects make the last update a real edit.
function withFreshNodes(graph: SceneGraph): SceneGraph {
  const copyAll = <Node extends object>(nodes: readonly Node[]): Node[] =>
    nodes.map((node) => ({ ...node }))
  return sceneGraphOf({
    ...graph,
    nodes: copyAll(graph.nodes),
    walls: copyAll(graph.walls),
    rooms: copyAll(graph.rooms),
    underlays: copyAll(graph.underlays),
    openings: copyAll(graph.openings),
    dimensions: copyAll(graph.dimensions),
    stairs: copyAll(graph.stairs),
    furniture: copyAll(graph.furniture),
    elements: Object.fromEntries(
      Object.entries(graph.elements).map(([kindId, nodes]) => [kindId, copyAll(nodes)]),
    ),
  })
}

// The fade targets hold the live materials they fade, so they compare by what they target.
function comparable(extent: SceneExtent) {
  return {
    ...extent,
    nearWallTargets: extent.nearWallTargets.map(({ materials, ...target }) => ({
      ...target,
      materialCount: materials.length,
    })),
  }
}

function firstMeshOf(object: Object3D): Mesh {
  let found: Mesh | undefined
  object.traverse((child) => {
    if (found === undefined && child instanceof Mesh) found = child
  })
  if (found === undefined) throw new Error('The scene holds no mesh')
  return found
}

function recolor(mesh: Mesh): void {
  for (const material of [mesh.material].flat()) {
    ;(material as unknown as { color: { set(color: number): void } }).color.set(RED)
  }
}

function duplicateElementKeys(nodes: readonly { element: { kind: string; id: string } }[]) {
  const keys = nodes.map(({ element }) => `${element.kind}:${element.id}`)
  return keys.filter((key, index) => keys.indexOf(key) !== index)
}

describe('an edited view holds the scene a fresh view holds', () => {
  describe.each(fixtureNames)('the %s fixture', (name) => {
    const target = HARNESS_FIXTURES[name]

    it('is held the same after a visit to another fixture', () => {
      const other =
        HARNESS_FIXTURES[fixtureNames[(fixtureNames.indexOf(name) + 1) % fixtureNames.length]!]
      const fresh = viewOf([target])
      const edited = viewOf([other, withFreshNodes(target)])

      expectSameScene(edited.root, fresh.root)
      expect(comparable(edited.extent)).toEqual(comparable(fresh.extent))
      fresh.dispose()
      edited.dispose()
    })

    it('is held the same after growing from one floor to the whole', () => {
      const firstFloor = floorIdOf(target.nodes[0]!)
      const oneFloor = scopeSceneGraph(target, (floorId) => floorId === firstFloor)
      const fresh = viewOf([target])
      const edited = viewOf([oneFloor, withFreshNodes(target)])

      expectSameScene(edited.root, fresh.root)
      expect(comparable(edited.extent)).toEqual(comparable(fresh.extent))
      fresh.dispose()
      edited.dispose()
    })
  })
})

// This block goes away with buildFramedScene.
describe('the scene view draws the meshes buildFramedScene draws', () => {
  describe.each(fixtureNames)('the %s fixture', (name) => {
    it.each([false, true])('with the edge overlay %s', (edgeOverlay) => {
      const target = HARNESS_FIXTURES[name]
      const view = viewOf([target], edgeOverlay)
      const { root, ...extent } = buildFramedScene(target, {}, { edgeOverlay })

      expectSameMeshes(view.root, root)
      expect(comparable(view.extent)).toEqual(comparable(extent))
      view.dispose()
    })
  })
})

describe('the harness fixtures', () => {
  it.each(fixtureNames)(
    'give no two openings or furniture pieces one element key in %s',
    (name) => {
      const { openings, furniture } = HARNESS_FIXTURES[name]

      expect(duplicateElementKeys(openings)).toEqual([])
      expect(duplicateElementKeys(furniture)).toEqual([])
    },
  )
})

describe('expectSameScene', () => {
  const shell = HARNESS_FIXTURES.shell

  it('fails when a mesh has moved', () => {
    const a = viewOf([shell])
    const b = viewOf([shell])
    firstMeshOf(b.root).position.x += MOVE_MM

    expect(() => expectSameScene(a.root, b.root)).toThrow()
  })

  it('fails when a material color has changed', () => {
    const a = viewOf([shell])
    const b = viewOf([shell])
    recolor(firstMeshOf(b.root))

    expect(() => expectSameScene(a.root, b.root)).toThrow()
  })

  it('fails when an element is missing', () => {
    const a = viewOf([shell])
    const b = viewOf([shell])
    const mesh = firstMeshOf(b.root)
    mesh.parent?.remove(mesh)

    expect(() => expectSameScene(a.root, b.root)).toThrow()
  })
})

describe('expectSameMeshes', () => {
  it('fails when a mesh has moved', () => {
    const a = viewOf([HARNESS_FIXTURES.shell])
    const b = viewOf([HARNESS_FIXTURES.shell])
    firstMeshOf(b.root).position.x += MOVE_MM

    expect(() => expectSameMeshes(a.root, b.root)).toThrow()
  })
})
