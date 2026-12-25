import { describe, it, expect, afterEach } from 'vitest'
import { screen, cleanup, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { deriveFloorPlanGeometry, type Project } from '../../core'
import {
  dispatcherFor,
  drawPartition,
  GROUND_FLOOR_ID,
  onlyRoomOn,
  twoLoopsWithRecordHolding,
  twoLoopsWithoutRecords,
} from '../../core/commands/testing/room-record-fixtures'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { renderInspectorOn } from './inspector-test-support'

afterEach(cleanup)

function renderWithGroundRoomSelected(project: Project) {
  const rendered = renderInspectorOn(project)
  act(() => {
    rendered.selection.select(elementRefOf(onlyRoomOn(project, GROUND_FLOOR_ID).id))
  })
  return rendered
}

function expectGroundRoomSelected(rendered: ReturnType<typeof renderInspectorOn>) {
  const currentId = onlyRoomOn(rendered.session.getProject(), GROUND_FLOOR_ID).id
  expect(rendered.selection.getSelectedElements()).toEqual([elementRefOf(currentId)])
  expect(screen.getByLabelText('Name')).toBeInTheDocument()
}

describe('Inspector selection of a room whose record comes and goes', () => {
  it('keeps the room selected when a field is cleared on a room that has no record', async () => {
    const user = userEvent.setup()
    const rendered = renderWithGroundRoomSelected(twoLoopsWithoutRecords())

    await user.type(screen.getByLabelText('Sub-purpose'), '{Enter}')

    expect(rendered.session.getProject().roomRecords ?? []).toEqual([])
    expectGroundRoomSelected(rendered)
  })

  it('keeps the room selected when the last field of its record is cleared', async () => {
    const user = userEvent.setup()
    const rendered = renderWithGroundRoomSelected(
      twoLoopsWithRecordHolding({ subPurpose: 'Dining' }),
    )

    await user.clear(screen.getByLabelText('Sub-purpose'))
    await user.type(screen.getByLabelText('Sub-purpose'), '{Enter}')

    expect(rendered.session.getProject().roomRecords ?? []).toEqual([])
    expectGroundRoomSelected(rendered)
  })

  it('keeps the room selected when the first naming of the room is undone', async () => {
    const user = userEvent.setup()
    const rendered = renderWithGroundRoomSelected(twoLoopsWithoutRecords())
    await user.type(screen.getByLabelText('Name'), 'Kitchen{Enter}')

    act(() => {
      rendered.session.undo()
    })

    expect(rendered.session.getProject().roomRecords ?? []).toEqual([])
    expectGroundRoomSelected(rendered)
  })

  it('keeps the room selected when the first naming of the room is redone', async () => {
    const user = userEvent.setup()
    const rendered = renderWithGroundRoomSelected(twoLoopsWithoutRecords())
    await user.type(screen.getByLabelText('Name'), 'Kitchen{Enter}')
    act(() => {
      rendered.session.undo()
    })

    act(() => {
      rendered.session.redo()
    })

    expect(rendered.session.getProject().roomRecords?.map((record) => record.name)).toEqual([
      'Kitchen',
    ])
    expectGroundRoomSelected(rendered)
    expect(screen.getByLabelText('Name')).toHaveValue('Kitchen')
  })
})

function twoRoomsOnGroundFloor(): Project {
  const dispatcher = dispatcherFor(twoLoopsWithoutRecords())
  dispatcher.dispatch(drawPartition())
  return dispatcher.committed()
}

function groundRoomIds(project: Project): string[] {
  const floor = project.floors.find((candidate) => candidate.id === GROUND_FLOOR_ID)
  if (floor === undefined) throw new Error('expected the ground floor')
  const { rooms } = deriveFloorPlanGeometry(floor, { records: project.roomRecords })
  return rooms.map((room) => room.id)
}

function renderTwoRooms() {
  const project = twoRoomsOnGroundFloor()
  const rendered = renderInspectorOn(project)
  const [firstId, secondId, ...others] = groundRoomIds(project)
  if (firstId === undefined || secondId === undefined || others.length > 0) {
    throw new Error('expected two rooms on the ground floor')
  }
  const select = (roomId: string) =>
    act(() => {
      rendered.selection.select(elementRefOf(roomId))
    })
  // Storing a field can give the first room a new id, so it is found as the room that is
  // not the second one.
  const selectFirst = () => {
    const ids = groundRoomIds(rendered.session.getProject())
    select(ids.find((id) => id !== secondId) ?? firstId)
  }
  select(firstId)
  return { ...rendered, selectFirst, selectSecond: () => select(secondId) }
}

describe('Inspector storage of a room sub-purpose typed without Enter', () => {
  it('keeps the sub-purpose after a press outside the field, as one undo step', async () => {
    const user = userEvent.setup()
    const { session, selectFirst, selectSecond } = renderTwoRooms()

    await user.type(screen.getByLabelText('Sub-purpose'), 'Cold Pantry')
    await user.click(document.body)
    selectSecond()
    expect(screen.getByLabelText('Sub-purpose')).toHaveValue('')
    selectFirst()

    expect(screen.getByLabelText('Sub-purpose')).toHaveValue('Cold Pantry')
    act(() => {
      session.undo()
    })
    expect(screen.getByLabelText('Sub-purpose')).toHaveValue('')
    expect(session.getProject().roomRecords ?? []).toEqual([])
  })
})
