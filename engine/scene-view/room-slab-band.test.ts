import type * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { meshesDrawing } from '../scene/room-cut-test-support'
import { BUILTIN_ELEMENT_BUILDERS } from './builtin-builders'
import { squareRoomNode } from './element-builder-test-support'
import { createSceneView } from './scene-view'
import {
  groundFloor,
  show,
  updateAndLook,
  watchGeometries,
} from './scene-view-resources-test-support'
import { GROUND_FLOOR_ID, graphOf, inputOf } from './scene-view-test-support'

const DEEP_SLAB_MM = 562

const roomAlone = () => ({ ...squareRoomNode(), floorId: GROUND_FLOOR_ID })
const roomOverAFloor = () => ({ ...roomAlone(), slabThickness: DEEP_SLAB_MM })
const graphWith = (room: ReturnType<typeof roomAlone>) =>
  graphOf([groundFloor()], { rooms: [room] })

/** The sides of a slab that carry no surface of their own: the band over a floor below. */
const bandMeshes = (root: THREE.Object3D): THREE.Mesh[] =>
  meshesDrawing(root, 'exteriorFace').filter((mesh) => mesh.userData.surface === undefined)

/** Shows the room before and after the change, and draws the frame that frees what it retired. */
function change(before: ReturnType<typeof roomAlone>, after: ReturnType<typeof roomAlone>) {
  const view = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
  const watcher = watchGeometries(view)
  updateAndLook(view, watcher, inputOf(graphWith(before)))
  view.frameDrawn()
  const bandBefore = bandMeshes(view.root).map((mesh) => mesh.geometry)
  updateAndLook(view, watcher, inputOf(graphWith(after)))
  view.frameDrawn()
  const fresh = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
  show(fresh, [inputOf(graphWith(after))])
  return { view, watcher, bandBefore, fresh }
}

describe('the band of a room that gains or loses a floor below', () => {
  it('is built when the room gains a floor below, and the old slab is freed', () => {
    const { view, watcher, bandBefore, fresh } = change(roomAlone(), roomOverAFloor())

    expect(bandBefore).toEqual([])
    expect(bandMeshes(view.root).length).toBeGreaterThan(0)
    const retired = watcher.retired()
    expect(retired.length).toBeGreaterThan(0)
    expect(retired.map(watcher.disposalsOf)).toEqual(retired.map(() => 1))
    expect(view.resourceCounts()).toEqual(fresh.resourceCounts())
  })

  it('is gone and freed when the room loses the floor below', () => {
    const { view, watcher, bandBefore, fresh } = change(roomOverAFloor(), roomAlone())

    expect(bandBefore.length).toBeGreaterThan(0)
    expect(bandMeshes(view.root)).toEqual([])
    expect(bandBefore.map(watcher.disposalsOf)).toEqual(bandBefore.map(() => 1))
    expect(view.resourceCounts()).toEqual(fresh.resourceCounts())
  })
})
