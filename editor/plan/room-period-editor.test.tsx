import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  roomTarget,
  setRoomPeriod,
  UNSET_PERIOD,
  type PeriodId,
  type ProjectCommand,
  type SET_ROOM_PERIOD,
} from '../../core'
import { RoomPeriodEditor } from './room-period-editor'

// A single tagged room, fixed so the displayed value and any dispatched command
// payload are both deterministic.
const TARGET = roomTarget({ id: 'room:record:parlor', recordId: 'parlor' })
const SEEDED_PERIOD = 'victorian'
const CHOSEN_PERIOD = 'edwardian'

function renderEditor(
  period: PeriodId | undefined,
  dispatch: (command: unknown) => void,
  inherited: PeriodId = 'victorian',
) {
  render(
    <RoomPeriodEditor target={TARGET} period={period} inherited={inherited} dispatch={dispatch} />,
  )
}

function selectedText(): string | null {
  return screen.getByRole('option', { selected: true }).textContent
}

function optionTexts(): (string | null)[] {
  return screen.getAllByRole('option').map((option) => option.textContent)
}

function lastCommand(dispatch: ReturnType<typeof vi.fn>): ProjectCommand<typeof SET_ROOM_PERIOD> {
  return dispatch.mock.calls[0]?.[0] as ProjectCommand<typeof SET_ROOM_PERIOD>
}

afterEach(cleanup)

describe('RoomPeriodEditor', () => {
  it('shows the seeded period as the selected value of a labeled period select', () => {
    renderEditor(SEEDED_PERIOD, vi.fn())

    expect(screen.getByLabelText('Period')).toHaveValue(SEEDED_PERIOD)
  })

  it('offers a leading Inherit option and a named option per builtin period', () => {
    renderEditor(SEEDED_PERIOD, vi.fn())

    const select = screen.getByLabelText('Period')
    const options = screen.getAllByRole('option')
    expect(options[0]).toHaveTextContent('Inherit (Victorian)')
    expect(options[0]).toHaveValue('')
    const victorian = screen.getByRole('option', { name: 'Victorian, c. 1837-1901' })
    const edwardian = screen.getByRole('option', { name: 'Edwardian, c. 1901-1918' })
    expect(select).toContainElement(victorian)
    expect(select).toContainElement(edwardian)
  })

  it('selects Inherit, naming the period the room inherits, while it has none of its own', () => {
    renderEditor(undefined, vi.fn(), 'edwardian')

    expect(screen.getByLabelText('Period')).toHaveValue('')
    expect(selectedText()).toBe('Inherit (Edwardian)')
    expect(optionTexts()[0]).toBe('Inherit (Edwardian)')
  })

  it('keeps a period the registry does not list selected, last in the list', () => {
    const dispatch = vi.fn()

    renderEditor('modern', dispatch)

    expect(screen.getByLabelText('Period')).toHaveValue('modern')
    expect(selectedText()).toBe('Unknown (modern)')
    expect(optionTexts().at(-1)).toBe('Unknown (modern)')
    expect(dispatch).not.toHaveBeenCalled()
  })

  it('offers no unset period to a room that stores a dated one', () => {
    renderEditor(SEEDED_PERIOD, vi.fn())

    expect(optionTexts()).not.toContain('Not set')
    expect(optionTexts()).not.toContain('Unknown')
  })

  it('selects Not set for a room that stores the unset period', () => {
    renderEditor(UNSET_PERIOD, vi.fn())

    expect(screen.getByLabelText('Period')).toHaveValue(UNSET_PERIOD)
    expect(selectedText()).toBe('Not set')
  })

  it('dispatches setRoomPeriod with the chosen registry id when a period is selected', async () => {
    const dispatch = vi.fn()
    const user = userEvent.setup()
    renderEditor(SEEDED_PERIOD, dispatch)

    await user.selectOptions(screen.getByLabelText('Period'), CHOSEN_PERIOD)

    const expected = setRoomPeriod(TARGET, CHOSEN_PERIOD)
    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(lastCommand(dispatch).type).toBe(expected.type)
    expect(lastCommand(dispatch).params).toEqual(expected.params)
  })

  it('dispatches setRoomPeriod with undefined when the Inherit option is selected', async () => {
    const dispatch = vi.fn()
    const user = userEvent.setup()
    renderEditor(SEEDED_PERIOD, dispatch)

    await user.selectOptions(screen.getByLabelText('Period'), '')

    const expected = setRoomPeriod(TARGET, undefined)
    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(lastCommand(dispatch).type).toBe(expected.type)
    expect(lastCommand(dispatch).params).toEqual(expected.params)
  })
})
