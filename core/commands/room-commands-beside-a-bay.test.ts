import { describe, expect, it } from 'vitest'
import { houseFloor, houseProject, southBay } from '../bay/bay-house-test-support'
import type { Project, RoomRecord } from '../model/types'
import { deriveFloorPlanGeometry } from '../topology/floor-plan-geometry'
import { removeElements } from './handlers/element-commands'
import { roomTarget, setRoomName } from './handlers/room-commands'
import { addWall } from './handlers/wall-commands'
import { dispatcherFor } from './testing/room-record-fixtures'

const FACETS = ['bay:bay-1:facet:0', 'bay:bay-1:facet:1', 'bay:bay-1:facet:2']

function houseWithBay(): Project {
  return houseProject(houseFloor([southBay()]))
}

function roomsOf(project: Project) {
  const [floor] = project.floors
  if (floor === undefined) throw new Error('expected a floor')
  return deriveFloorPlanGeometry(floor, { records: project.roomRecords }).rooms
}

function onlyRecordOf(project: Project): RoomRecord {
  const [record] = project.roomRecords ?? []
  if (record === undefined) throw new Error('expected a room record')
  return record
}

/** The project after the user names its one room, through the id that the views show. */
function named(project: Project) {
  const [room] = roomsOf(project)
  if (room === undefined) throw new Error('expected a room')
  const dispatcher = dispatcherFor(project)
  dispatcher.dispatch(setRoomName(roomTarget(room), 'Parlor'))
  return dispatcher
}

describe('naming a room that reaches into a bay', () => {
  it('gives the room a record that names its walls and leaves the faces of the bay out', () => {
    const project = houseWithBay()

    named(project)

    const record = onlyRecordOf(project)
    expect(record.name).toBe('Parlor')
    expect(record.boundary.map(({ wallId }) => wallId).sort()).toEqual([
      'east',
      'north',
      'south',
      'west',
    ])
    expect(roomsOf(project).map(({ recordId }) => recordId)).toEqual([record.id])
  })

  it('keeps the name when the bay is removed', () => {
    const project = houseWithBay()
    const dispatcher = named(project)
    const inTheBay = onlyRecordOf(project).boundary.filter(({ wallId }) => FACETS.includes(wallId))

    dispatcher.dispatch(removeElements([{ kind: 'bay', id: 'bay-1' }]))

    const [room] = roomsOf(project)
    expect(inTheBay).toEqual([])
    expect(room?.polygon).toHaveLength(4)
    expect(room?.recordId).toBe(onlyRecordOf(project).id)
  })
})

describe('a wall edit on a floor with a bay', () => {
  it('rewrites the record of the room with the faces that the room has, the facets left out', () => {
    const project = houseWithBay()
    const dispatcher = named(project)

    dispatcher.dispatch(addWall('ground', { x: 6500, y: 0 }, { x: 6500, y: 6000 }))

    const record = onlyRecordOf(project)
    const room = roomsOf(project).find(({ recordId }) => recordId === record.id)
    expect(roomsOf(project)).toHaveLength(2)
    expect(room?.faces.map(({ wallId }) => wallId)).toEqual(expect.arrayContaining(FACETS))
    expect(record.boundary).toEqual(room?.faces.filter(({ wallId }) => !FACETS.includes(wallId)))
    expect(record.boundary.map(({ wallId }) => wallId)).toEqual(expect.arrayContaining(['south']))
  })
})
