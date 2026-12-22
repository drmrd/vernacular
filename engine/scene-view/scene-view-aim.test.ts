import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { aimSceneAt } from '../index'
import { horizontalWall } from '../scene/wall-test-support'
import { worldAt } from '../scene/wall-winding-test-support'
import { GROUND_FLOOR_ID, floorNode, graphOf, inputOf } from './scene-view-test-support'
import { BUILTIN_ELEMENT_BUILDERS } from './builtin-builders'
import { createSceneView } from './scene-view'

const CAMERA_FAR = 20000
const CAMERA_HEIGHT_MM = 1200
const CAMERA_BACK_MM = 3000
const AIM_X_MM = 2000
const VIEWPORT_HEIGHT_PX = 720

const groundFloor = () => floorNode(GROUND_FLOOR_ID, 0)
const wallGraph = () =>
  graphOf([groundFloor()], { walls: [horizontalWall({ floorId: GROUND_FLOOR_ID })] })
const emptyGraph = () => graphOf([groundFloor()])

/** A request for the pointer at the middle of a camera that looks level at the wall. */
function requestAtTheWall() {
  const camera = new THREE.PerspectiveCamera(60, 1, 1, CAMERA_FAR)
  camera.position.copy(worldAt({ x: AIM_X_MM, y: -CAMERA_BACK_MM }, CAMERA_HEIGHT_MM))
  camera.lookAt(worldAt({ x: AIM_X_MM, y: 0 }, CAMERA_HEIGHT_MM))
  camera.updateMatrixWorld(true)
  return {
    raycaster: new THREE.Raycaster(),
    camera,
    ndc: { x: 0, y: 0 },
    viewportHeightPx: VIEWPORT_HEIGHT_PX,
  }
}

describe('a scene view reporting where a pointer ray lands', () => {
  it('aims what the scene aim gives for the same ray over its root', () => {
    const view = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
    view.update(inputOf(wallGraph()))
    view.root.updateMatrixWorld(true)
    const request = requestAtTheWall()

    const aim = view.aim(request)

    expect(aim.hit).toBeDefined()
    expect(aim).toEqual(aimSceneAt({ ...request, root: view.root }))
  })

  it('casts at the root of the latest update', () => {
    const view = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
    view.update(inputOf(wallGraph()))
    view.root.updateMatrixWorld(true)
    const before = view.aim(requestAtTheWall())

    view.update(inputOf(emptyGraph()))
    view.root.updateMatrixWorld(true)
    const request = requestAtTheWall()
    const after = view.aim(request)

    expect(before.hit).toBeDefined()
    expect(after.hit).toBeUndefined()
    expect(after).toEqual(aimSceneAt({ ...request, root: view.root }))
  })
})
