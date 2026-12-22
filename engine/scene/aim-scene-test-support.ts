import * as THREE from 'three'

import { markFadedForPicking } from './faded-for-picking'

/** A wall 2000 wide and 2000 high whose front face stands at z = 100, centered on x = 0 and y = 0. */
export const WALL_FRONT_Z = 100
export const WALL_HALF_WIDTH = 1000
const WALL_HEIGHT = 2000
const WALL_THICKNESS = 2 * WALL_FRONT_Z
const CAMERA_FAR = 100000
const FADED_BOX_SIDE = 500

export const EYE_DISTANCE = 5000
export const FIELD_OF_VIEW_DEG = 50
export const VIEWPORT_HEIGHT_PX = 800

/** Millimeters from the eye to the front face of the wall. */
export const DISTANCE_TO_WALL = EYE_DISTANCE - WALL_FRONT_Z

export function wallMesh(): THREE.Mesh {
  return new THREE.Mesh(
    new THREE.BoxGeometry(2 * WALL_HALF_WIDTH, WALL_HEIGHT, WALL_THICKNESS),
    new THREE.MeshBasicMaterial(),
  )
}

/** A perspective camera on the z axis looking at the wall, aspect 1. */
export function cameraFacingTheWall(fieldOfView = FIELD_OF_VIEW_DEG): THREE.PerspectiveCamera {
  const camera = new THREE.PerspectiveCamera(fieldOfView, 1, 1, CAMERA_FAR)
  camera.position.set(0, 0, EYE_DISTANCE)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld(true)
  return camera
}

/** A root holding the wall, with its matrices up to date. */
export function rootOfTheWall(...inFront: THREE.Object3D[]): THREE.Group {
  const root = new THREE.Group()
  root.add(wallMesh(), ...inFront)
  root.updateMatrixWorld(true)
  return root
}

const IN_FRONT_Z = 1500

/** A box in front of the wall on the ray through the middle, its material marked as faded. */
export function fadedBoxInFront(): THREE.Mesh {
  const material = new THREE.MeshBasicMaterial()
  markFadedForPicking(material, true)
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(FADED_BOX_SIDE, FADED_BOX_SIDE, WALL_THICKNESS),
    material,
  )
  mesh.position.set(0, 0, IN_FRONT_Z)
  return mesh
}

const LINE_Z = 2000
const LINE_HALF_LENGTH = 500

/** A drawing-aid line across the middle of the view, in front of the wall. */
export function lineInFront(): THREE.Line {
  const line = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-LINE_HALF_LENGTH, 0, LINE_Z),
      new THREE.Vector3(LINE_HALF_LENGTH, 0, LINE_Z),
    ]),
    new THREE.LineBasicMaterial(),
  )
  return line
}
