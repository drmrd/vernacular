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

function renderUnrecordedRoom() {
  const user = userEvent.setup()
  return { ...renderWithGroundRoomSelected(twoLoopsWithoutRecords()), user }
}

function expectOneRecord(rendered: ReturnType<typeof renderInspectorOn>) {
  expect(rendered.session.getProject().roomRecords).toHaveLength(1)
}

describe('Inspector focus when the first stored field gives a room its record', () => {
  it.each([
    { label: 'Name', typed: 'Scullery' },
    { label: 'Sub-purpose', typed: 'Cold pantry' },
    { label: 'Ceiling height', typed: '3' },
  ])('stays in the same $label field after Enter', async ({ label, typed }) => {
    const rendered = renderUnrecordedRoom()
    const field = screen.getByLabelText(label)
    await rendered.user.clear(field)

    await rendered.user.type(field, `${typed}{Enter}`)

    expectOneRecord(rendered)
    expect(screen.getByLabelText(label)).toBe(field)
    expect(field).toHaveFocus()
  })

  it.each([
    { label: 'Purpose', value: 'kitchen' },
    { label: 'Period', value: 'edwardian' },
    { label: 'Style', value: 'craftsman' },
  ])('stays on the same $label list after a choice', async ({ label, value }) => {
    const rendered = renderUnrecordedRoom()
    const list = screen.getByLabelText(label)

    await rendered.user.selectOptions(list, value)

    expectOneRecord(rendered)
    expect(screen.getByLabelText(label)).toBe(list)
    expect(list).toHaveFocus()
  })

  it.each([
    { from: 'Name', to: 'Ceiling height' },
    { from: 'Sub-purpose', to: 'Period' },
  ])('moves to $to when Tab leaves $from', async ({ from, to }) => {
    const rendered = renderUnrecordedRoom()
    await rendered.user.type(screen.getByLabelText(from), 'Scullery')

    await rendered.user.tab()

    expectOneRecord(rendered)
    expect(screen.getByLabelText(to)).toHaveFocus()
  })

  it.each(['Name', 'Sub-purpose'])('moves to Period on a click that leaves %s', async (from) => {
    const rendered = renderUnrecordedRoom()
    await rendered.user.type(screen.getByLabelText(from), 'Scullery')

    await rendered.user.click(screen.getByLabelText('Period'))

    expectOneRecord(rendered)
    expect(screen.getByLabelText('Period')).toHaveFocus()
  })

  it('stays in the same field when an undo takes the record away again', async () => {
    const rendered = renderUnrecordedRoom()
    const field = screen.getByLabelText('Sub-purpose')
    await rendered.user.type(field, 'Cold pantry{Enter}')

    act(() => {
      rendered.session.undo()
    })

    expect(rendered.session.getProject().roomRecords ?? []).toEqual([])
    expect(screen.getByLabelText('Sub-purpose')).toBe(field)
    expect(field).toHaveFocus()
    expect(field).toHaveValue('')
  })

  it('stays in the same field when a wall divides the room and its record then goes', async () => {
    const rendered = renderUnrecordedRoom()
    const field = screen.getByLabelText('Sub-purpose')
    await rendered.user.type(field, 'Cold pantry{Enter}')

    act(() => {
      rendered.session.dispatch(drawPartition())
    })

    expect(groundRoomIds(rendered.session.getProject())).toHaveLength(2)
    expect(screen.getByLabelText('Sub-purpose')).toBe(field)
    expect(field).toHaveFocus()

    await rendered.user.clear(field)
    await rendered.user.type(field, '{Enter}')

    expect(rendered.session.getProject().roomRecords ?? []).toEqual([])
    expect(screen.getByLabelText('Sub-purpose')).toBe(field)
    expect(field).toHaveFocus()
  })

  it('gives another room its own fields, not the text half typed for this one', async () => {
    const user = userEvent.setup()
    const { selectSecond } = renderTwoRooms()
    await user.type(screen.getByLabelText('Sub-purpose'), 'Cold pantry{Enter}')
    await user.type(screen.getByLabelText('Sub-purpose'), ' shelves')

    selectSecond()

    expect(screen.getByLabelText('Sub-purpose')).toHaveValue('')
  })
})
