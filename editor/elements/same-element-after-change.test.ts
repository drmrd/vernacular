import { describe, expect, it } from 'vitest'
import { addWall, roomTarget, setRoomName, type RoomSceneNode } from '../../core'
import {
  LEFT_POINT,
  PARTITION_WALL_ID,
  RIGHT_POINT,
  roomNodeAt,
  twoRoomProject,
} from '../../core/commands/testing/room-finish-fixtures'
import { GROUND_FLOOR_ID } from '../../core/commands/testing/room-record-fixtures'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { createEditorSession } from '../../session/testing'
import { isSameElementAfterChange, type ElementInGraph } from './same-element-after-change'

function sessionOfTwoRooms() {
  const session = createEditorSession(twoRoomProject())
  const roomAt = (point = LEFT_POINT) => roomNodeAt(session.getProject(), point)
  const inGraph = ({ element }: Pick<RoomSceneNode, 'element'>): ElementInGraph => ({
    element,
    graph: session.getSceneGraph(),
  })
  const nameLeftRoom = () => session.dispatch(setRoomName(roomTarget(roomAt()), 'Parlor'))
  return { session, roomAt, inGraph, nameLeftRoom }
}

describe('isSameElementAfterChange', () => {
  it('holds for a room before and after its first name, and in reverse', () => {
    const { roomAt, inGraph, nameLeftRoom } = sessionOfTwoRooms()
    const unnamed = inGraph(roomAt())
    nameLeftRoom()
    const named = inGraph(roomAt())

    expect(named.element).not.toEqual(unnamed.element)
    expect(isSameElementAfterChange(unnamed, named)).toBe(true)
    expect(isSameElementAfterChange(named, unnamed)).toBe(true)
  })

  it('holds for a room that keeps its record while a new wall gives it other faces', () => {
    const { session, roomAt, inGraph, nameLeftRoom } = sessionOfTwoRooms()
    nameLeftRoom()
    const before = inGraph(roomAt())
    session.dispatch(addWall(GROUND_FLOOR_ID, { x: 0, y: 2000 }, { x: 2000, y: 2000 }))
    const after = inGraph(roomAt())

    expect(after.element).toEqual(before.element)
    expect(isSameElementAfterChange(before, after)).toBe(true)
  })

  it('holds for one wall in two graphs', () => {
    const { inGraph, nameLeftRoom } = sessionOfTwoRooms()
    const wall = { element: elementRefOf(`wall:${PARTITION_WALL_ID}`) }
    const before = inGraph(wall)
    nameLeftRoom()

    expect(isSameElementAfterChange(before, inGraph(wall))).toBe(true)
  })

  it('does not hold for two rooms, in one graph or across a change', () => {
    const { roomAt, inGraph, nameLeftRoom } = sessionOfTwoRooms()
    const left = inGraph(roomAt())

    expect(isSameElementAfterChange(left, inGraph(roomAt(RIGHT_POINT)))).toBe(false)
    nameLeftRoom()
    expect(isSameElementAfterChange(left, inGraph(roomAt(RIGHT_POINT)))).toBe(false)
  })

  it('does not hold for a room and a wall', () => {
    const { roomAt, inGraph } = sessionOfTwoRooms()
    const room = inGraph(roomAt())
    const wall = inGraph({ element: elementRefOf(`wall:${PARTITION_WALL_ID}`) })

    expect(isSameElementAfterChange(room, wall)).toBe(false)
    expect(isSameElementAfterChange(wall, room)).toBe(false)
  })
})
