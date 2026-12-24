import * as THREE from 'three'

import { roomSurfaceRef, type Point, type RoomSceneNode } from '../../core'
import { GROUND } from '../../core/scene/room-cut-test-support'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { floorNode, graphOf } from '../scene-view/scene-view-test-support'
import { sceneOnce } from '../testing'
import { buildRoomShell } from './room-builder'
import { worldAt } from './wall-winding-test-support'

// The structure under an upper story 3000 mm above a story with 2438 mm walls.
export const DEEP_SLAB_MM = 562
export const IN_THE_SLAB_MM = -300

/** The room with a floor below it. */
export function deep(room: RoomSceneNode): RoomSceneNode {
  return { ...room, slabThickness: DEEP_SLAB_MM }
}

export function shellOf(room: RoomSceneNode): THREE.Group {
  const group = buildRoomShell(room, new NeutralMaterialProvider())
  group.updateMatrixWorld(true)
  return group
}

/** The scene a view draws for the room alone, where a pick can name the room. */
export function sceneOf(room: RoomSceneNode): THREE.Object3D {
  const { root } = sceneOnce(graphOf([floorNode(GROUND, 0)], { rooms: [room] }))
  root.updateMatrixWorld(true)
  return root
}

export const floorPickOf = (room: RoomSceneNode) => ({
  element: room.element,
  surface: roomSurfaceRef('room-floor', room),
})

/** A pick that names the room and no surface to paint. */
export const bandPickOf = (room: RoomSceneNode) => ({ element: room.element, surface: null })

export interface Sight {
  readonly from: Point
  readonly to: Point
}

/** A level ray from over one plan point toward another. */
export function level({ from, to }: Sight, height: number): THREE.Raycaster {
  const start = worldAt(from, height)
  return new THREE.Raycaster(start, worldAt(to, height).sub(start).normalize())
}
