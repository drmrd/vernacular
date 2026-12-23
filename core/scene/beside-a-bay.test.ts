import { describe, expect, it } from 'vitest'
import { houseFloor, houseProject, southBay } from '../bay/bay-house-test-support'
import { addBay } from '../commands/handlers/bay-commands'
import { dispatcherFor } from '../commands/testing/room-record-fixtures'
import { createOpening } from '../model/factories'
import type { Floor, Project, RoomRecord } from '../model/types'
import { deriveFloorPlanGeometry } from '../topology/floor-plan-geometry'
import { deriveSceneGraph } from './scene-graph'

const door = createOpening({
  id: 'door',
  type: 'single-swing-door',
  hostWallId: 'south',
  position: 1500,
  width: 900,
})

function parlorRecord(floor: Floor): RoomRecord {
  const [room] = deriveFloorPlanGeometry(floor).rooms
  if (room === undefined) throw new Error('expected a room on the floor')
  return {
    id: 'parlor',
    floorId: floor.id,
    boundary: room.faces.map(({ wallId, side }) => ({ wallId, side })),
    anchor: { x: 4000, y: 3000 },
    name: 'Parlor',
  }
}

function houseWithParlor(): Project {
  const floor = houseFloor([], { openings: [door] })
  return { ...houseProject(floor), roomRecords: [parlorRecord(floor)] }
}

describe('what stays as it was when a wall gets a bay', () => {
  it('the saved room records, object for object, and the name and the id of their room', () => {
    const project = houseWithParlor()
    const records = project.roomRecords
    const [before] = deriveSceneGraph(project).rooms

    dispatcherFor(project).dispatch(addBay('ground', southBay()))

    expect(project.roomRecords).toBe(records)
    const { rooms } = deriveSceneGraph(project)
    expect(rooms.map(({ id, name }) => ({ id, name }))).toEqual([
      { id: before?.id, name: 'Parlor' },
    ])
  })

  it('a door beside the bay, and the id, the path, and the thickness of every drawn wall', () => {
    const project = houseWithParlor()
    const before = deriveSceneGraph(project)

    dispatcherFor(project).dispatch(addBay('ground', southBay()))

    const after = deriveSceneGraph(project)
    expect(after.openings.find(({ id }) => id === 'opening:door')).toEqual(before.openings[0])
    for (const wall of before.walls) {
      expect(after.walls.find(({ id }) => id === wall.id)).toMatchObject(wall)
    }
  })
})
