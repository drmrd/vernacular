import { describe, expect, it } from 'vitest'
import { houseFloor, houseProject, houseWall, southBay } from '../bay/bay-house-test-support'
import type { Project, RoomRecord } from '../model/types'
import { deriveFloorPlanGeometry } from '../topology/floor-plan-geometry'
import { removeElements } from './handlers/element-commands'
import { roomTarget, setRoomName } from './handlers/room-commands'
import { dispatcherFor } from './testing/room-record-fixtures'

/** A partition drawn across the mouth of the sample bay, from 2800 to 5200 on the south wall. */
const PARTITION = houseWall('partition', { x: 2800, y: 0 }, { x: 5200, y: 0 })

function houseWithPartitionedBay(): Project {
  const walls = [...houseFloor().walls, PARTITION]
  return houseProject(houseFloor([southBay()], { walls }))
}

function roomsOf(project: Project) {
  const [floor] = project.floors
  if (floor === undefined) throw new Error('expected a floor')
  return deriveFloorPlanGeometry(floor, { records: project.roomRecords }).rooms
}

/** The house room and the room of the bay, each named through its own record. */
function namedHouseAndBay() {
  const project = houseWithPartitionedBay()
  const dispatcher = dispatcherFor(project)
  const [house, bay] = [...roomsOf(project)].sort((a, b) => b.area - a.area)
  if (house === undefined || bay === undefined) throw new Error('expected two rooms')
  dispatcher.dispatch(setRoomName(roomTarget(house), 'Hall'))
  const bayRoom = roomsOf(project).find(({ recordId }) => recordId === undefined)
  if (bayRoom === undefined) throw new Error('expected the room of the bay')
  dispatcher.dispatch(setRoomName(roomTarget(bayRoom), 'Bay room'))
  const nameOf = (recordId: string | undefined) =>
    project.roomRecords?.find(({ id }) => id === recordId)?.name
  return { project, dispatcher, nameOf }
}

describe('two named rooms, the house and a bay shut off from it by a partition', () => {
  it('give each room its own record', () => {
    const { project, nameOf } = namedHouseAndBay()

    const rooms = [...roomsOf(project)].sort((a, b) => b.area - a.area)

    expect(rooms.map(({ recordId }) => nameOf(recordId))).toEqual(['Hall', 'Bay room'])
  })

  it('leave the house its name when the bay is removed', () => {
    const { project, dispatcher, nameOf } = namedHouseAndBay()

    dispatcher.dispatch(removeElements([{ kind: 'bay', id: 'bay-1' }]))

    expect(roomsOf(project).map(({ recordId }) => nameOf(recordId))).toEqual(['Hall'])
  })

  it('leave the merged room the name of the house when the partition is removed', () => {
    const { project, dispatcher, nameOf } = namedHouseAndBay()

    dispatcher.dispatch(removeElements([{ kind: 'wall', id: 'partition' }]))

    expect(roomsOf(project).map(({ recordId }) => nameOf(recordId))).toEqual(['Hall'])
  })
})

describe('a record saved with the three facets of a bay among its faces', () => {
  it('is read without an error, and no two rooms take one record', () => {
    const facets = ['bay:bay-1:facet:0', 'bay:bay-1:facet:1', 'bay:bay-1:facet:2']
    const record: RoomRecord = {
      id: 'saved',
      floorId: 'ground',
      name: 'Parlor',
      boundary: ['south', 'east', 'north', 'west', ...facets].map((wallId) => ({
        wallId,
        side: 'positive',
      })),
      anchor: { x: 1000, y: 1000 },
    }
    const project = { ...houseProject(houseFloor([southBay()])), roomRecords: [record] }

    const rooms = roomsOf(project)

    expect(rooms).toHaveLength(1)
    const bound = rooms.map(({ recordId }) => recordId).filter((id) => id !== undefined)
    expect(new Set(bound).size).toBe(bound.length)
  })
})
