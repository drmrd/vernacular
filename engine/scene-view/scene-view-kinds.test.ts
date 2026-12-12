import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { SKIP_EDGE_OVERLAY } from './element-builder'
import {
  GROUND_FLOOR_ID,
  UPPER_ELEVATION_MM,
  UPPER_FLOOR_ID,
  builtObjectFor,
  edgeLineCount,
  floorGroupOf,
  floorNode,
  graphOf,
  inputOf,
  markerBuilder,
  markerNode,
  viewWith,
} from './scene-view-test-support'
import { createSceneView } from './scene-view'
import { BUILTIN_ELEMENT_BUILDERS } from './builtin-builders'

const SKIPPED_SIDE_MM = 1
const groundFloor = () => floorNode(GROUND_FLOOR_ID, 0)
const marker = (id: string) => ({ kind: 'marker', id })

function mesh(object: THREE.Object3D | undefined): THREE.Mesh {
  if (!(object instanceof THREE.Mesh)) throw new Error('expected a built mesh')
  return object
}

describe('a scene view with a registered kind the engine has no code for', () => {
  it('places each object in the group of the floor its node names', () => {
    const { builder } = markerBuilder()
    const view = viewWith(builder)
    const nodes = [markerNode('on-ground'), markerNode('on-upper', UPPER_FLOOR_ID)]

    view.update(
      inputOf(
        graphOf([groundFloor(), floorNode(UPPER_FLOOR_ID, UPPER_ELEVATION_MM)], {
          elements: { marker: nodes },
        }),
      ),
    )

    const ground = floorGroupOf(view.root, GROUND_FLOOR_ID)
    const upper = floorGroupOf(view.root, UPPER_FLOOR_ID)
    expect(builtObjectFor(ground, marker('on-ground'))).toBeDefined()
    expect(builtObjectFor(ground, marker('on-upper'))).toBeUndefined()
    expect(builtObjectFor(upper, marker('on-upper'))).toBeDefined()
  })

  it('makes its meshes cast shadows', () => {
    const { builder } = markerBuilder()
    const view = viewWith(builder)

    view.update(inputOf(graphOf([groundFloor()], { elements: { marker: [markerNode('m1')] } })))

    expect(mesh(builtObjectFor(view.root, marker('m1'))).castShadow).toBe(true)
  })

  it('gives each mesh one edge line with the overlay on, and keeps it one through another update', () => {
    const { builder } = markerBuilder()
    const view = viewWith(builder)
    const first = markerNode('m1')
    const graph = (...markers: (typeof first)[]) =>
      graphOf([groundFloor()], { elements: { marker: markers } })
    view.update(inputOf(graph(first), { edgeOverlay: true }))
    const built = mesh(builtObjectFor(view.root, marker('m1')))
    expect(edgeLineCount(built)).toBe(1)

    view.update(inputOf(graph(first, markerNode('m2')), { edgeOverlay: true }))

    expect(builtObjectFor(view.root, marker('m1'))).toBe(built)
    expect(edgeLineCount(built)).toBe(1)
    expect(edgeLineCount(mesh(builtObjectFor(view.root, marker('m2'))))).toBe(1)
  })

  it('gives no edge line to an object that asks to be skipped', () => {
    const { builder } = markerBuilder(() => {
      const skipped = new THREE.Mesh(
        new THREE.BoxGeometry(SKIPPED_SIDE_MM, SKIPPED_SIDE_MM, SKIPPED_SIDE_MM),
        new THREE.MeshBasicMaterial(),
      )
      skipped.userData[SKIP_EDGE_OVERLAY] = true
      return skipped
    })
    const view = viewWith(builder)

    view.update(
      inputOf(graphOf([groundFloor()], { elements: { marker: [markerNode('m1')] } }), {
        edgeOverlay: true,
      }),
    )

    expect(edgeLineCount(mesh(builtObjectFor(view.root, marker('m1'))))).toBe(0)
  })

  it('ignores the nodes of a kind with no builder', () => {
    const view = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
    const graph = graphOf([groundFloor()], { elements: { marker: [markerNode('m1')] } })

    expect(() => view.update(inputOf(graph))).not.toThrow()

    expect(builtObjectFor(view.root, marker('m1'))).toBeUndefined()
  })

  it('does not build a node whose floor is not in the graph', () => {
    const { build, builder } = markerBuilder()
    const view = viewWith(builder)
    const graph = graphOf([groundFloor()], {
      elements: { marker: [markerNode('lost', 'nowhere')] },
    })

    expect(() => view.update(inputOf(graph))).not.toThrow()

    expect(build).not.toHaveBeenCalled()
    expect(builtObjectFor(view.root, marker('lost'))).toBeUndefined()
  })

  it('removes the object of a kind whose last node is deleted', () => {
    const geometry = new THREE.BoxGeometry(SKIPPED_SIDE_MM, SKIPPED_SIDE_MM, SKIPPED_SIDE_MM)
    const { builder } = markerBuilder(() => new THREE.Mesh(geometry, new THREE.MeshBasicMaterial()))
    const view = viewWith(builder)
    view.update(inputOf(graphOf([groundFloor()], { elements: { marker: [markerNode('m1')] } })))
    expect(builtObjectFor(view.root, marker('m1'))).toBeDefined()

    view.update(inputOf(graphOf([groundFloor()])))

    expect(builtObjectFor(view.root, marker('m1'))).toBeUndefined()
  })
})
