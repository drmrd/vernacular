import { describe, expect, it } from 'vitest'
import type { Point, Project, RoomRecord } from '../model/types'
import { deriveFloorPlanGeometry } from '../topology/floor-plan-geometry'
import type { PlanRoom } from '../topology/wall-face-records'
import { removeElements } from './handlers/element-commands'
import { roomTarget, setRoomName, setRoomPurpose } from './handlers/room-commands'
import { addWall } from './handlers/wall-commands'
import {
  dispatcherFor,
  GROUND_FLOOR_ID,
  newRecordTarget,
  onlyRoomOn,
  twoLoopsWithoutRecords,
  twoLoopsWithRecordHolding,
} from './testing/room-record-fixtures'

/** West of the middle of the loop, so the west part is the larger one. */
const PARTITION_X = 2500
const PARTITION_SOUTH: Point = { x: PARTITION_X, y: 0 }
const PARTITION_NORTH: Point = { x: PARTITION_X, y: 3000 }

const recordsOf = (project: Project): readonly RoomRecord[] => project.roomRecords ?? []

function groundRoomTarget(project: Project) {
  return roomTarget(onlyRoomOn(project, GROUND_FLOOR_ID))
}

describe('setRoomName with a text that holds no name', () => {
  it.each(['', '   '])('changes nothing for a room with no record, given %j', (text) => {
    const project = twoLoopsWithoutRecords()
    const dispatcher = dispatcherFor(project)

    const outcome = dispatcher.dispatch(setRoomName(newRecordTarget(project), text))

    expect(outcome).toMatchObject({ status: 'unchanged' })
    expect(recordsOf(project)).toEqual([])
    expect(dispatcher.canUndo()).toBe(false)
  })

  it.each(['', '   '])('removes a record that held only the name, given %j', (text) => {
    const project = twoLoopsWithRecordHolding({ name: 'Kitchen' })
    const before = recordsOf(project)
    const dispatcher = dispatcherFor(project)

    dispatcher.dispatch(setRoomName(groundRoomTarget(project), text))
    expect(recordsOf(project)).toEqual([])
    dispatcher.undo()

    expect(recordsOf(project)).toEqual(before)
  })

  it.each(['', '   '])('takes the name off a record that holds more, given %j', (text) => {
    const project = twoLoopsWithRecordHolding({ name: 'Kitchen', purpose: 'kitchen' })

    dispatcherFor(project).dispatch(setRoomName(groundRoomTarget(project), text))

    const [record] = recordsOf(project)
    expect(record?.name).toBeUndefined()
    expect(record?.purpose).toBe('kitchen')
  })

  it('leaves no record once the purpose beside a stored empty name is cleared', () => {
    const project = twoLoopsWithRecordHolding({ name: '', purpose: 'kitchen' })

    dispatcherFor(project).dispatch(setRoomPurpose(groundRoomTarget(project), undefined))

    expect(recordsOf(project)).toEqual([])
  })
})

/** The two parts of the divided ground floor room, west first. */
function partsOf(project: Project): PlanRoom[] {
  const floor = project.floors.find((candidate) => candidate.id === GROUND_FLOOR_ID)!
  const { rooms } = deriveFloorPlanGeometry(floor, { records: recordsOf(project) })
  const westEdge = (room: PlanRoom) => Math.min(...room.polygon.map((point) => point.x))
  return [...rooms].sort((first, second) => westEdge(first) - westEdge(second))
}

/** The ground floor room divided, with the west part named first and then the east part. */
function dividedAndNamed() {
  const project = twoLoopsWithoutRecords()
  const dispatcher = dispatcherFor(project)
  dispatcher.dispatch(addWall(GROUND_FLOOR_ID, PARTITION_SOUTH, PARTITION_NORTH))
  const partitionId = project.floors[0]!.walls.at(-1)!.id
  dispatcher.dispatch(setRoomName(roomTarget(partsOf(project)[0]!), 'Larder'))
  dispatcher.dispatch(setRoomName(roomTarget(partsOf(project)[1]!), 'Kitchen'))
  const removePartition = removeElements([{ kind: 'wall', id: partitionId }])
  return { project, dispatcher, removePartition }
}

describe('two rooms merged after one of them lost its name', () => {
  it('give the merged room the name of the other one', () => {
    const { project, dispatcher, removePartition } = dividedAndNamed()

    dispatcher.dispatch(setRoomName(roomTarget(partsOf(project)[0]!), ''))
    dispatcher.dispatch(removePartition)

    expect(onlyRoomOn(project, GROUND_FLOOR_ID).name).toBe('Kitchen')
  })

  it('give a stored empty name no claim on the merged room, and keep its record', () => {
    const { project, removePartition } = dividedAndNamed()
    const stored: Project = {
      ...project,
      roomRecords: recordsOf(project).map((record) =>
        record.name === 'Larder' ? { ...record, name: '' } : record,
      ),
    }

    dispatcherFor(stored).dispatch(removePartition)

    expect(onlyRoomOn(stored, GROUND_FLOOR_ID).name).toBe('Kitchen')
    expect(recordsOf(stored).map((record) => record.name)).toEqual(['', 'Kitchen'])
  })
})
