import { describe, expect, it } from 'vitest'
import { createFloor } from '../model/factories'
import type { Point, Project, RoomRecord } from '../model/types'
import { deriveFloorPlanGeometry } from '../topology/floor-plan-geometry'
import {
  LARGE_OUTER,
  MIDDLE_INNER,
  THIN_MM,
  innerWalls,
  outerRoomOf,
  outerWalls,
} from '../topology/room-around-a-room-test-support'
import { holdsAnchor } from '../topology/room-records'
import { setWallThickness } from './handlers/wall-commands'
import {
  GROUND_FLOOR_ID,
  PARLOR_RECORD_ID,
  dispatcherFor,
  twoLoopsWithoutRecords,
} from './testing/room-record-fixtures'

const THICKENED_MM = 610
/** On the floor beside an inner wall of 114 mm, and on the body of one of 610 mm. */
const ANCHOR: Point = { x: 2300, y: 3500 }

function groundRooms(project: Project) {
  return deriveFloorPlanGeometry(project.floors[0]!, { records: project.roomRecords }).rooms
}

function houseWithANamedRoomAroundAnother(): Project {
  const floor = createFloor(GROUND_FLOOR_ID, {
    id: GROUND_FLOOR_ID,
    walls: [...outerWalls(LARGE_OUTER), ...innerWalls(MIDDLE_INNER, THIN_MM)],
  })
  const project = { ...twoLoopsWithoutRecords(), floors: [floor] }
  const record: RoomRecord = {
    id: PARLOR_RECORD_ID,
    floorId: GROUND_FLOOR_ID,
    boundary: outerRoomOf(groundRooms(project)).faces.map(({ wallId, side }) => ({ wallId, side })),
    anchor: ANCHOR,
    name: 'Parlor',
  }
  return { ...project, roomRecords: [record] }
}

describe('the record of a room around another room as the inner walls grow thick', () => {
  const thickenings = innerWalls(MIDDLE_INNER, THIN_MM).map(({ id }) =>
    setWallThickness(GROUND_FLOOR_ID, id, THICKENED_MM),
  )

  function thickened() {
    const project = houseWithANamedRoomAroundAnother()
    const dispatcher = dispatcherFor(project)
    for (const command of thickenings) dispatcher.dispatch(command)
    return { project, dispatcher }
  }

  it('moves its anchor onto the floor and stays on its room', () => {
    const { project } = thickened()

    const outer = outerRoomOf(groundRooms(project))
    const [record] = project.roomRecords!

    expect(outer.recordId).toBe(PARLOR_RECORD_ID)
    expect(record!.anchor).not.toEqual(ANCHOR)
    expect(holdsAnchor(outer, record!)).toBe(true)
  })

  it('gets its old anchor back when the thickness changes are undone', () => {
    const { project, dispatcher } = thickened()

    for (let step = 0; step < thickenings.length; step += 1) dispatcher.undo()

    expect(project.roomRecords?.map(({ anchor }) => anchor)).toEqual([ANCHOR])
  })
})
