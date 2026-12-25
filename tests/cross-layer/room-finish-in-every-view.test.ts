import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import {
  assignSurfaceTreatment,
  colorFromHex,
  deriveSceneGraph,
  solidTreatment,
  type RoomSceneNode,
} from '../../core'
import {
  LEFT_POINT,
  RIGHT_POINT,
  leftRoomSession,
  roomNodeAt,
  twoStoryRoomProject,
} from '../../core/commands/testing/room-finish-fixtures'
import { GROUND_FLOOR_ID } from '../../core/commands/testing/room-record-fixtures'
import { roomFillColors } from '../../editor/plan/room-fill-colors'
import { meshesDrawing } from '../../engine/scene/room-cut-test-support'
import { findByEntityId, sceneOnce } from '../../engine/testing'

const STORY_RED = '#aa2211'
const OWN_BLUE = '#1133cc'

const solid = (hex: string) => solidTreatment(colorFromHex(hex), 'matte')

/** The colors in which the 3D view draws the walking surface of the room. */
function floorColorsIn3d(root: THREE.Object3D, room: RoomSceneNode): Set<string> {
  const group = findByEntityId(root, room.id)
  if (group === null) throw new Error(`the scene has no ${room.id}`)
  return new Set(
    meshesDrawing(group, 'top')
      .flatMap((mesh) => [mesh.material].flat())
      .filter((material) => material.name === 'top')
      .map((material) => `#${(material as THREE.MeshStandardMaterial).color.getHexString()}`),
  )
}

describe('the floor finish of a room', () => {
  it('has in the plan fill the color of the floor of that room in 3D', () => {
    const { project, dispatcher, finish } = leftRoomSession(twoStoryRoomProject())
    const storyFloor = { kind: 'floor', floorId: GROUND_FLOOR_ID } as const
    dispatcher.dispatch(assignSurfaceTreatment(storyFloor, solid(STORY_RED)))
    finish(solid(OWN_BLUE))
    const rooms = [LEFT_POINT, RIGHT_POINT].map((point) => roomNodeAt(project, point))
    const { root } = sceneOnce(deriveSceneGraph(project), { paint: project.paint })

    const planFills = roomFillColors(project.paint, rooms)

    expect(rooms.map((room) => planFills.get(room.id))).toEqual([OWN_BLUE, STORY_RED])
    for (const room of rooms) {
      expect(floorColorsIn3d(root, room)).toEqual(new Set([planFills.get(room.id)]))
    }
  })
})
