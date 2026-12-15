import { describe, it, expect, afterEach } from 'vitest'
import { screen, cleanup, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Project } from '../../core'
import {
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
