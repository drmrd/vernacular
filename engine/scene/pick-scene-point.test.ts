import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { deriveSceneGraph, type Point } from '../../core'
import { twoStoryRoomProject } from '../../core/commands/testing/room-finish-fixtures'
import { sceneOnce } from '../testing'
import { pickScene } from './pick-scene'
import { worldAt } from './wall-winding-test-support'

const AIM_HEIGHT = 1200
const OVERHEAD = 20000
const IN_THE_LEFT_ROOM: Point = { x: 1000, y: 1500 }

const project = twoStoryRoomProject()

function drawnHouse(): THREE.Object3D {
  const { root } = sceneOnce(deriveSceneGraph(project))
  root.updateMatrixWorld(true)
  return root
}

/** A level ray from inside the left room of a story toward its south wall, along plan y = 0. */
function towardSouthWall(elevation: number): THREE.Raycaster {
  const from = worldAt(IN_THE_LEFT_ROOM, elevation + AIM_HEIGHT)
  const to = worldAt({ x: IN_THE_LEFT_ROOM.x, y: 0 }, elevation + AIM_HEIGHT)
  return new THREE.Raycaster(from, to.sub(from).normalize())
}

describe('the place of a pick', () => {
  it.each(project.floors.map((floor) => [floor.id, floor] as const))(
    'is where a wall of story %s is hit, in plan millimeters',
    (_, floor) => {
      const south = floor.walls[0]!

      const picked = pickScene(towardSouthWall(floor.elevation), drawnHouse())

      expect(picked.element).toEqual({ kind: 'wall', id: south.id })
      expect(picked.point).toEqual({
        x: expect.closeTo(IN_THE_LEFT_ROOM.x),
        y: expect.closeTo(south.thickness / 2),
      })
    },
  )

  it('is null when the ray strikes nothing', () => {
    const skyward = new THREE.Raycaster(
      worldAt(IN_THE_LEFT_ROOM, OVERHEAD),
      new THREE.Vector3(0, 1, 0),
    )

    expect(pickScene(skyward, drawnHouse()).point).toBeNull()
  })
})
