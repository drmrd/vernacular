import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  roomTarget,
  setRoomSubPurpose,
  type ProjectCommand,
  type SET_ROOM_SUB_PURPOSE,
} from '../../core'
import { RoomSubPurposeEditor } from './room-sub-purpose-editor'

// A single selected room, fixed so the displayed value and the dispatched
// command payload are both deterministic.
const TARGET = roomTarget({ id: 'room:record:parlor', recordId: 'parlor' })
const SEEDED_SUB_PURPOSE = 'Silver Pantry'
const ENTERED_SUB_PURPOSE = 'Cold Pantry'

function renderEditor(subPurpose: string | undefined, dispatch: (command: unknown) => void) {
  render(<RoomSubPurposeEditor target={TARGET} subPurpose={subPurpose} dispatch={dispatch} />)
}

function lastCommand(
  dispatch: ReturnType<typeof vi.fn>,
): ProjectCommand<typeof SET_ROOM_SUB_PURPOSE> {
  return dispatch.mock.calls[0]?.[0] as ProjectCommand<typeof SET_ROOM_SUB_PURPOSE>
}

afterEach(cleanup)

describe('RoomSubPurposeEditor', () => {
  it('shows the seeded sub-purpose in a labeled input', () => {
    renderEditor(SEEDED_SUB_PURPOSE, vi.fn())

    expect(screen.getByLabelText('Sub-purpose')).toHaveValue(SEEDED_SUB_PURPOSE)
  })

  it('dispatches one setRoomSubPurpose for the room when a value is committed with Enter', async () => {
    const dispatch = vi.fn()
    const user = userEvent.setup()
    renderEditor(SEEDED_SUB_PURPOSE, dispatch)

    const input = screen.getByLabelText('Sub-purpose')
    await user.clear(input)
    await user.type(input, `${ENTERED_SUB_PURPOSE}{Enter}`)

    const expected = setRoomSubPurpose(TARGET, ENTERED_SUB_PURPOSE)
    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(lastCommand(dispatch).type).toBe(expected.type)
    expect(lastCommand(dispatch).params).toEqual(expected.params)
  })

  it('dispatches setRoomSubPurpose with undefined when an empty value is committed with Enter', async () => {
    const dispatch = vi.fn()
    const user = userEvent.setup()
    renderEditor(SEEDED_SUB_PURPOSE, dispatch)

    const input = screen.getByLabelText('Sub-purpose')
    await user.clear(input)
    await user.type(input, '{Enter}')

    const expected = setRoomSubPurpose(TARGET, undefined)
    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(lastCommand(dispatch).type).toBe(expected.type)
    expect(lastCommand(dispatch).params).toEqual(expected.params)
  })
})

describe('RoomSubPurposeEditor when the focus leaves the field', () => {
  it('stores the typed text once', async () => {
    const dispatch = vi.fn()
    const user = userEvent.setup()
    renderEditor(SEEDED_SUB_PURPOSE, dispatch)

    const input = screen.getByLabelText('Sub-purpose')
    await user.clear(input)
    await user.type(input, ENTERED_SUB_PURPOSE)
    await user.tab()

    const expected = setRoomSubPurpose(TARGET, ENTERED_SUB_PURPOSE)
    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(lastCommand(dispatch).type).toBe(expected.type)
    expect(lastCommand(dispatch).params).toEqual(expected.params)
  })

  it('stores an emptied field as no sub-purpose', async () => {
    const dispatch = vi.fn()
    const user = userEvent.setup()
    renderEditor(SEEDED_SUB_PURPOSE, dispatch)

    await user.clear(screen.getByLabelText('Sub-purpose'))
    await user.tab()

    const expected = setRoomSubPurpose(TARGET, undefined)
    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(lastCommand(dispatch).type).toBe(expected.type)
    expect(lastCommand(dispatch).params).toEqual(expected.params)
  })

  it('sends no second command for text that Enter already stored', async () => {
    const dispatch = vi.fn()
    const user = userEvent.setup()
    renderEditor(SEEDED_SUB_PURPOSE, dispatch)

    const input = screen.getByLabelText('Sub-purpose')
    await user.clear(input)
    await user.type(input, `${ENTERED_SUB_PURPOSE}{Enter}`)
    await user.tab()

    expect(dispatch).toHaveBeenCalledTimes(1)
  })

  it('stores a second edit that returns to the shown text after Enter stored the first', async () => {
    const dispatch = vi.fn()
    const user = userEvent.setup()
    renderEditor(SEEDED_SUB_PURPOSE, dispatch)

    const input = screen.getByLabelText('Sub-purpose')
    await user.clear(input)
    await user.type(input, `${ENTERED_SUB_PURPOSE}{Enter}`)
    await user.clear(input)
    await user.type(input, SEEDED_SUB_PURPOSE)
    await user.tab()

    const expected = setRoomSubPurpose(TARGET, SEEDED_SUB_PURPOSE)
    expect(dispatch).toHaveBeenCalledTimes(2)
    expect(dispatch.mock.calls[1]?.[0]).toMatchObject({
      type: expected.type,
      params: expected.params,
    })
  })

  it.each([
    { field: 'a filled field', subPurpose: SEEDED_SUB_PURPOSE },
    { field: 'an empty field', subPurpose: undefined },
  ])('sends no command for $field left unchanged', async ({ subPurpose }) => {
    const dispatch = vi.fn()
    const user = userEvent.setup()
    renderEditor(subPurpose, dispatch)

    await user.click(screen.getByLabelText('Sub-purpose'))
    await user.tab()

    expect(dispatch).not.toHaveBeenCalled()
  })
})
