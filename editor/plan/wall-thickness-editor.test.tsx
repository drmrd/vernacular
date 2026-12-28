import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DEFAULT_METRIC_PREFERENCES, SET_WALL_THICKNESS, type ProjectCommand } from '../../core'
import { WallThicknessEditor } from './wall-thickness-editor'
import { rejectedOutcome } from './rejected-outcome-test-support'

// A single selected wall, fixed so the displayed value and the parsed dispatch
// payload are both deterministic.
const FLOOR_ID = 'ground'
const WALL_ID = 'wall-1'
const CURRENT_THICKNESS_MM = 100

// Metric preferences default the entry unit to metres, so a bare number is read
// as metres and the field never bakes a unit into its label.
const PREFERENCES = DEFAULT_METRIC_PREFERENCES

const LABEL = 'Thickness'
// 150 mm entered in metres is 0.15 m; the picker is used to switch to mm.
const METRE_ENTRY = '0.15'
const EXPECTED_PARSED_MM = 150
const UNPARSEABLE_ENTRY = 'abc'
const OUT_OF_RANGE_ENTRY = '-5'
const REFUSAL_SENTENCE = 'Thickness must be a positive length up to 100 m'

function renderEditor(dispatch: (command: unknown) => void) {
  render(
    <WallThicknessEditor
      floorId={FLOOR_ID}
      wallId={WALL_ID}
      thickness={CURRENT_THICKNESS_MM}
      dispatch={dispatch}
      preferences={PREFERENCES}
    />,
  )
}

// The total of a solid masonry wall, 231 mm, which is 0.231 m.
const PROFILE_THICKNESS_MM = 231
const FROM_PROFILE_NOTICE = 'The construction profile of the wall sets its thickness.'

function renderProfileEditor(dispatch: (command: unknown) => void) {
  render(
    <WallThicknessEditor
      floorId={FLOOR_ID}
      wallId={WALL_ID}
      thickness={PROFILE_THICKNESS_MM}
      fromProfile
      dispatch={dispatch}
      preferences={PREFERENCES}
    />,
  )
}

function unitPicker() {
  return screen.getByRole('group', { name: `${LABEL} unit` })
}

afterEach(cleanup)

describe('WallThicknessEditor', () => {
  it('labels the field without a baked-in unit and renders a metric entry-unit picker', () => {
    renderEditor(vi.fn())

    // The unit now lives in a selectable picker, so the label is the bare name.
    expect(screen.getByLabelText(LABEL)).toBeInstanceOf(HTMLInputElement)
    expect(within(unitPicker()).getByRole('button', { name: 'm' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('shows the current thickness as a bare magnitude in the default metric unit', () => {
    renderEditor(vi.fn())

    // 100 mm is 0.1 m; the value is bare because the unit lives in the picker.
    expect(screen.getByLabelText(LABEL)).toHaveValue('0.1')
  })

  it('dispatches one parsed setWallThickness when a bare metric entry is committed with Enter', async () => {
    const dispatch = vi.fn()
    const user = userEvent.setup()
    renderEditor(dispatch)

    const input = screen.getByLabelText(LABEL)
    await user.clear(input)
    await user.type(input, `${METRE_ENTRY}{Enter}`)

    expect(dispatch).toHaveBeenCalledTimes(1)
    const command = dispatch.mock.calls[0]?.[0] as ProjectCommand<typeof SET_WALL_THICKNESS>
    expect(command.type).toBe(SET_WALL_THICKNESS)
    expect(command.params).toEqual({
      floorId: FLOOR_ID,
      wallId: WALL_ID,
      thickness: EXPECTED_PARSED_MM,
    })
  })

  it('reads a bare number in millimetres after the entry unit is switched to mm', async () => {
    const dispatch = vi.fn()
    const user = userEvent.setup()
    renderEditor(dispatch)

    const input = screen.getByLabelText(LABEL)
    await user.click(within(unitPicker()).getByRole('button', { name: 'mm' }))
    await user.clear(input)
    await user.type(input, '150{Enter}')

    const command = dispatch.mock.calls[0]?.[0] as ProjectCommand<typeof SET_WALL_THICKNESS>
    expect(command.params.thickness).toBe(EXPECTED_PARSED_MM)
  })

  it('parses an inline unit suffix regardless of the selected entry unit', async () => {
    const dispatch = vi.fn()
    const user = userEvent.setup()
    renderEditor(dispatch)

    const input = screen.getByLabelText(LABEL)
    await user.clear(input)
    await user.type(input, '15 cm{Enter}')

    // 15 cm is 150 mm, even though the selected entry unit is metres.
    const command = dispatch.mock.calls[0]?.[0] as ProjectCommand<typeof SET_WALL_THICKNESS>
    expect(command.params.thickness).toBe(EXPECTED_PARSED_MM)
  })

  it('commits one parsed setWallThickness when a valid entry is committed on blur', async () => {
    const dispatch = vi.fn()
    const user = userEvent.setup()
    renderEditor(dispatch)

    const input = screen.getByLabelText(LABEL)
    await user.clear(input)
    await user.type(input, METRE_ENTRY)
    await user.tab()

    expect(dispatch).toHaveBeenCalledTimes(1)
    const command = dispatch.mock.calls[0]?.[0] as ProjectCommand<typeof SET_WALL_THICKNESS>
    expect(command.type).toBe(SET_WALL_THICKNESS)
    expect(command.params.thickness).toBe(EXPECTED_PARSED_MM)
  })

  it('dispatches nothing when an unparseable entry is committed with Enter', async () => {
    const dispatch = vi.fn()
    const user = userEvent.setup()
    renderEditor(dispatch)

    const input = screen.getByLabelText(LABEL)
    await user.clear(input)
    await user.type(input, `${UNPARSEABLE_ENTRY}{Enter}`)

    expect(dispatch).not.toHaveBeenCalled()
  })

  it('dispatches nothing when an unparseable entry is blurred', async () => {
    const dispatch = vi.fn()
    const user = userEvent.setup()
    renderEditor(dispatch)

    const input = screen.getByLabelText(LABEL)
    await user.clear(input)
    await user.type(input, UNPARSEABLE_ENTRY)
    await user.tab()

    expect(dispatch).not.toHaveBeenCalled()
  })

  it('shows an inline error and keeps the typed text when a commit is rejected for being out of range', async () => {
    const dispatch = vi.fn(() =>
      rejectedOutcome({
        rule: 'length/positive',
        message: REFUSAL_SENTENCE,
        detail: { label: 'Thickness', valueMm: -5 },
      }),
    )
    const user = userEvent.setup()
    renderEditor(dispatch)

    const input = screen.getByLabelText(LABEL)
    await user.clear(input)
    await user.type(input, `${OUT_OF_RANGE_ENTRY}{Enter}`)

    // The entered text is kept so the user can correct it in place.
    expect(input).toHaveValue(OUT_OF_RANGE_ENTRY)

    // A visible, recoverable error surfaces through the Field hint slot.
    const hint = document.querySelector('.ds-field__hint')
    expect(hint).toHaveTextContent(REFUSAL_SENTENCE)

    // The control is marked invalid and points at the error text.
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveAttribute('aria-describedby', hint?.getAttribute('id') ?? '')
  })
})

describe('WallThicknessEditor of a wall with a construction profile', () => {
  it('cannot be typed in when the construction profile sets the thickness, and says why', async () => {
    const dispatch = vi.fn()
    const user = userEvent.setup()
    renderProfileEditor(dispatch)

    const input = screen.getByLabelText(LABEL)
    await user.type(input, '9{Enter}')
    await user.tab()

    expect(dispatch).not.toHaveBeenCalled()
    expect(input).toHaveValue('0.231')
    expect(input).toHaveAttribute('readonly')
    expect(input).not.toBeDisabled()
    expect(input).toHaveAccessibleDescription(FROM_PROFILE_NOTICE)
    expect(input).not.toHaveAttribute('aria-invalid')
  })

  it('still changes the unit that a thickness from a profile is shown in', async () => {
    const dispatch = vi.fn()
    const user = userEvent.setup()
    renderProfileEditor(dispatch)

    await user.click(within(unitPicker()).getByRole('button', { name: 'mm' }))

    expect(screen.getByLabelText(LABEL)).toHaveValue('231')
    expect(screen.getByLabelText(LABEL)).toHaveAttribute('readonly')
    expect(dispatch).not.toHaveBeenCalled()
  })
})
