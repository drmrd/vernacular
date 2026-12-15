import { describe, expect, it, vi } from 'vitest'
import { roomTarget, setRoomName, setRoomPurpose, type Project } from '../../core'
import {
  drawPartition,
  GROUND_FLOOR_ID,
  onlyRoomOn,
  twoLoopsWithoutRecords,
  twoLoopsWithRecordHolding,
} from '../../core/commands/testing/room-record-fixtures'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { createEditorSession } from '../../session/testing'
import { createSelectionStore } from './selection-store'
import { followSelectedRooms } from './room-selection-follower'

const NEW_RECORD_ID = 'kitchen-record'

function groundRoom(project: Readonly<Project>) {
  return onlyRoomOn(project as Project, GROUND_FLOOR_ID)
}

function followingGroundRoomOf(project: Project) {
  const session = createEditorSession(project)
  const selection = createSelectionStore()
  const unsubscribe = followSelectedRooms(session, selection)
  selection.select(elementRefOf(groundRoom(project).id))
  return { session, selection, unsubscribe }
}

describe('followSelectedRooms', () => {
  it('keeps a room selected when a record is created for it', () => {
    const { session, selection } = followingGroundRoomOf(twoLoopsWithoutRecords())
    const target = roomTarget({ id: groundRoom(session.getProject()).id, recordId: NEW_RECORD_ID })

    session.dispatch(setRoomName(target, 'Kitchen'))

    const currentId = groundRoom(session.getProject()).id
    expect(currentId).toBe(`room:record:${NEW_RECORD_ID}`)
    expect(selection.getSelectedElements()).toEqual([elementRefOf(currentId)])
  })

  it('keeps a room selected when its record is removed', () => {
    const { session, selection } = followingGroundRoomOf(
      twoLoopsWithRecordHolding({ purpose: 'kitchen' }),
    )

    session.dispatch(setRoomPurpose(roomTarget(groundRoom(session.getProject())), undefined))

    const currentId = groundRoom(session.getProject()).id
    expect(currentId).toMatch(/^room:faces:/)
    expect(selection.getSelectedElements()).toEqual([elementRefOf(currentId)])
  })

  it('keeps a room selected through an undo that removes its record', () => {
    const { session, selection } = followingGroundRoomOf(twoLoopsWithoutRecords())
    const target = roomTarget({ id: groundRoom(session.getProject()).id, recordId: NEW_RECORD_ID })
    session.dispatch(setRoomName(target, 'Kitchen'))

    session.undo()

    expect(selection.getSelectedElements()).toEqual([
      elementRefOf(groundRoom(session.getProject()).id),
    ])
  })

  it('leaves the selection alone when the id of the selected room does not change', () => {
    const { session, selection } = followingGroundRoomOf(
      twoLoopsWithRecordHolding({ name: 'Kitchen' }),
    )
    const selectedBefore = selection.getSelectedElements()
    const onSelectionChange = vi.fn()
    selection.subscribe(onSelectionChange)

    session.dispatch(setRoomPurpose(roomTarget(groundRoom(session.getProject())), 'kitchen'))

    expect(selection.getSelectedElements()).toBe(selectedBefore)
    expect(onSelectionChange).not.toHaveBeenCalled()
  })

  it('keeps the reference of a selected room that no longer exists', () => {
    const { session, selection } = followingGroundRoomOf(twoLoopsWithoutRecords())
    const selectedBefore = selection.getSelectedElements()

    session.dispatch(drawPartition())

    expect(selection.getSelectedElements()).toEqual(selectedBefore)
  })

  it('leaves a selected element that is not a room as it is while it follows a room', () => {
    const { session, selection } = followingGroundRoomOf(twoLoopsWithoutRecords())
    const wall = elementRefOf(`wall:${GROUND_FLOOR_ID}-south`)
    selection.toggle(wall)
    const target = roomTarget({ id: groundRoom(session.getProject()).id, recordId: NEW_RECORD_ID })

    session.dispatch(setRoomName(target, 'Kitchen'))

    expect(selection.getSelectedElements()).toEqual([
      elementRefOf(groundRoom(session.getProject()).id),
      wall,
    ])
  })

  it('stops following once the returned function is called', () => {
    const { session, selection, unsubscribe } = followingGroundRoomOf(twoLoopsWithoutRecords())
    const selectedBefore = selection.getSelectedElements()
    const target = roomTarget({ id: groundRoom(session.getProject()).id, recordId: NEW_RECORD_ID })

    unsubscribe()
    session.dispatch(setRoomName(target, 'Kitchen'))

    expect(selection.getSelectedElements()).toEqual(selectedBefore)
  })
})
