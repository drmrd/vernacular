import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { BUILTIN_ELEMENT_BUILDERS } from '../scene-view/builtin-builders'
import { chairNode, squareRoomNode } from '../scene-view/element-builder-test-support'
import { createSceneView } from '../scene-view/scene-view'
import { builtObjectFor, floorNode, graphOf } from '../scene-view/scene-view-test-support'
import { expectSameScene } from './scene-compare'
import { sceneOnce } from './scene-once'

const furnishedRoom = () =>
  graphOf([floorNode('floor-1', 0)], { rooms: [squareRoomNode()], furniture: [chairNode()] })

const ROOM = { kind: 'room', id: 'parlor' }

function edgeLinesUnder(root: THREE.Object3D, element: { kind: string; id: string }): number {
  const object = builtObjectFor(root, element)
  if (object === undefined) throw new Error(`expected a built ${element.kind}`)
  let lines = 0
  object.traverse((child) => {
    if (child instanceof THREE.Line) lines += 1
  })
  return lines
}

describe('sceneOnce', () => {
  it('gives the root and extent of a fresh view updated once with the built-in builders', () => {
    const graph = furnishedRoom()
    const reference = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
    reference.update({ graph, edgeOverlay: false, showRoof: true })

    const { root, extent, view } = sceneOnce(graph)

    expect(root).toBe(view.root)
    expect(extent).toBe(view.extent)
    expectSameScene(root, reference.root)
    expect(extent.bounds).toEqual(reference.extent.bounds)
    expect(builtObjectFor(root, ROOM)).toBeDefined()
    expect(edgeLinesUnder(root, ROOM)).toBe(0)
  })

  it('draws with the options it is given in place of the defaults', () => {
    const { root } = sceneOnce(furnishedRoom(), { edgeOverlay: true })

    expect(edgeLinesUnder(root, ROOM)).toBeGreaterThan(0)
  })
})
