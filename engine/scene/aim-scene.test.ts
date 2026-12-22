import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { GROUND_PICK_TIE_MM } from '../../core'
import { aimSceneAt } from '../index'

import {
  DISTANCE_TO_WALL,
  EYE_DISTANCE,
  FIELD_OF_VIEW_DEG,
  VIEWPORT_HEIGHT_PX,
  WALL_FRONT_Z,
  cameraFacingTheWall,
  fadedBoxInFront,
  lineInFront,
  rootOfTheWall,
} from './aim-scene-test-support'
import { addGroundPlane } from './ground-plane'

// The pointer ray of the 3D pane, as plain data: where it starts, which way it goes, what it hits,
// and how much one screen pixel covers (ADR-0292). It hits what a click picks.

const MIDDLE = { x: 0, y: 0 }
const OFF_MIDDLE = { x: 0.5, y: -0.25 }
const BEYOND_THE_WALL = { x: 1, y: 0 }
const ONE = 1
const TWO = 2
const PRECISION = 6
const OVERHEAD = 5000
const SLAB_SIDE = 4000
const SLAB_THICKNESS = 100

function aimAt(
  root: THREE.Object3D,
  ndc = MIDDLE,
  camera: THREE.PerspectiveCamera = cameraFacingTheWall(),
) {
  return aimSceneAt({
    raycaster: new THREE.Raycaster(),
    camera,
    root,
    ndc,
    viewportHeightPx: VIEWPORT_HEIGHT_PX,
  })
}

describe('aimSceneAt', () => {
  it('starts at the eye and goes straight ahead through the middle of the view', () => {
    const aim = aimAt(rootOfTheWall())

    expect(aim.origin).toEqual({ x: 0, y: 0, z: EYE_DISTANCE })
    expect(aim.direction.x).toBeCloseTo(0, PRECISION)
    expect(aim.direction.y).toBeCloseTo(0, PRECISION)
    expect(aim.direction.z).toBeCloseTo(-1, PRECISION)
  })

  it('gives a unit direction through the pointer for a pointer off the middle', () => {
    const reach = Math.tan(THREE.MathUtils.degToRad(FIELD_OF_VIEW_DEG / TWO))
    const toward = new THREE.Vector3(OFF_MIDDLE.x * reach, OFF_MIDDLE.y * reach, -1).normalize()

    const { direction } = aimAt(rootOfTheWall(), OFF_MIDDLE)

    expect(Math.hypot(direction.x, direction.y, direction.z)).toBeCloseTo(ONE, PRECISION)
    expect(direction.x).toBeCloseTo(toward.x, PRECISION)
    expect(direction.y).toBeCloseTo(toward.y, PRECISION)
    expect(direction.z).toBeCloseTo(toward.z, PRECISION)
  })

  it('gives the point and the distance where the ray strikes a wall', () => {
    const { hit } = aimAt(rootOfTheWall())

    expect(hit?.point.x).toBeCloseTo(0, PRECISION)
    expect(hit?.point.y).toBeCloseTo(0, PRECISION)
    expect(hit?.point.z).toBeCloseTo(WALL_FRONT_Z, PRECISION)
    expect(hit?.distance).toBeCloseTo(DISTANCE_TO_WALL, PRECISION)
  })

  it('gives no hit for a ray that misses everything', () => {
    const { hit } = aimAt(rootOfTheWall(), BEYOND_THE_WALL)

    expect(hit).toBeUndefined()
  })

  it('goes through a faded mesh in front of the wall, as a click does', () => {
    const { hit } = aimAt(rootOfTheWall(fadedBoxInFront()))

    expect(hit?.distance).toBeCloseTo(DISTANCE_TO_WALL, PRECISION)
  })

  it('goes through a drawing-aid line in front of the wall, as a click does', () => {
    const { hit } = aimAt(rootOfTheWall(lineInFront()))

    expect(hit?.distance).toBeCloseTo(DISTANCE_TO_WALL, PRECISION)
  })

  it('covers the height of the view over the viewport height at one millimeter from the eye', () => {
    for (const fieldOfView of [FIELD_OF_VIEW_DEG, 30, 90]) {
      const { pixelSpread } = aimAt(rootOfTheWall(), MIDDLE, cameraFacingTheWall(fieldOfView))

      const expected =
        (TWO * Math.tan(THREE.MathUtils.degToRad(fieldOfView / TWO))) / VIEWPORT_HEIGHT_PX
      expect(pixelSpread).toBeCloseTo(expected, PRECISION)
    }
  })

  it('holds plain numbers only, with no Three.js type', () => {
    const aim = aimAt(rootOfTheWall())

    for (const vector of [aim.origin, aim.direction, aim.hit?.point]) {
      expect(Object.getPrototypeOf(vector)).toBe(Object.prototype)
    }
    expect(JSON.parse(JSON.stringify(aim))).toEqual(aim)
  })
})

describe('aimSceneAt over a floor slab level with the lawn', () => {
  /** A camera above the slab, tipped a hair off vertical, as the pick tests aim. */
  function cameraOverTheSlab(): THREE.PerspectiveCamera {
    const camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW_DEG, 1, 1, 100000)
    camera.position.set(0, OVERHEAD, 0)
    camera.lookAt(ONE, 0, 0)
    camera.updateMatrixWorld(true)
    return camera
  }

  /** The root of a slab whose top lies `below` millimeters under the lawn, and the lawn. */
  function slabBelowTheLawn(below: number): THREE.Group {
    const root = new THREE.Group()
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(SLAB_SIDE, SLAB_THICKNESS, SLAB_SIDE),
      new THREE.MeshBasicMaterial(),
    )
    slab.position.set(0, -below - SLAB_THICKNESS / TWO, 0)
    root.add(slab)
    addGroundPlane(root)
    root.updateMatrixWorld(true)
    return root
  }

  it('hits the slab when its top lies within the pick tie behind the lawn', () => {
    const { hit } = aimAt(slabBelowTheLawn(GROUND_PICK_TIE_MM / TWO), MIDDLE, cameraOverTheSlab())

    expect(hit?.point.y).toBeCloseTo(-GROUND_PICK_TIE_MM / TWO, 2)
  })

  it('hits the lawn when the slab lies deeper than the pick tie behind it', () => {
    const { hit } = aimAt(slabBelowTheLawn(GROUND_PICK_TIE_MM * 5), MIDDLE, cameraOverTheSlab())

    expect(hit?.point.y).toBeCloseTo(0, 2)
  })
})
