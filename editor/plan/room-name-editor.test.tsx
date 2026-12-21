import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { roomTarget, setRoomName, type ProjectCommand, type SET_ROOM_NAME } from '../../core'
import { RoomNameEditor } from './room-name-editor'

// A single selected room, fixed so the displayed value and the dispatched
// command payload are both deterministic.
const TARGET = roomTarget({ id: 'room:record:parlor', recordId: 'parlor' })
const CURRENT_NAME = 'Parlor'
const ENTERED_NAME = 'Front Parlor'

function renderEditor(name: string, dispatch: (command: unknown) => void) {
  render(<RoomNameEditor target={TARGET} name={name} dispatch={dispatch} />)
}

function lastCommand(dispatch: ReturnType<typeof vi.fn>): ProjectCommand<typeof SET_ROOM_NAME> {
  return dispatch.mock.calls[0]?.[0] as ProjectCommand<typeof SET_ROOM_NAME>
}

afterEach(cleanup)

describe('RoomNameEditor', () => {
  it('shows the current effective room name in a labeled input', () => {
    renderEditor(CURRENT_NAME, vi.fn())

    expect(screen.getByLabelText(/name/i)).toHaveValue(CURRENT_NAME)
  })

  it('dispatches one setRoomName for the room when a name is committed with Enter', async () => {
    const dispatch = vi.fn()
    const user = userEvent.setup()
    renderEditor(CURRENT_NAME, dispatch)

    const input = screen.getByLabelText(/name/i)
    await user.clear(input)
    await user.type(input, `${ENTERED_NAME}{Enter}`)

    const expected = setRoomName(TARGET, ENTERED_NAME)
    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(lastCommand(dispatch).type).toBe(expected.type)
    expect(lastCommand(dispatch).params).toEqual(expected.params)
  })

  it('dispatches one setRoomName for the room when the name is committed on blur', async () => {
    const dispatch = vi.fn()
    const user = userEvent.setup()
    renderEditor(CURRENT_NAME, dispatch)

    const input = screen.getByLabelText(/name/i)
    await user.clear(input)
    await user.type(input, ENTERED_NAME)
    await user.tab()

    const expected = setRoomName(TARGET, ENTERED_NAME)
    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(lastCommand(dispatch).type).toBe(expected.type)
    expect(lastCommand(dispatch).params).toEqual(expected.params)
  })

  it('dispatches setRoomName with an empty name when the input is cleared and committed', async () => {
    const dispatch = vi.fn()
    const user = userEvent.setup()
    renderEditor(CURRENT_NAME, dispatch)

    const input = screen.getByLabelText(/name/i)
    await user.clear(input)
    await user.type(input, '{Enter}')

    const expected = setRoomName(TARGET, '')
    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(lastCommand(dispatch).type).toBe(expected.type)
    expect(lastCommand(dispatch).params).toEqual(expected.params)
  })

  it('renders the name input through the styled design-system field wrapper', () => {
    renderEditor(CURRENT_NAME, vi.fn())

    const input = screen.getByLabelText(/name/i)
    expect(input.closest('.ds-field')).not.toBeNull()
  })
})
