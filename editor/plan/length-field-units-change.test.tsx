import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  DEFAULT_IMPERIAL_PREFERENCES,
  DEFAULT_METRIC_PREFERENCES,
  type UnitPreferences,
} from '../../core'
import { LengthField } from './length-field'

const LABEL = 'Ground level'
const FIVE_FEET_MM = 1524

function renderFollowingUnits(preferences: UnitPreferences, onCommitMm: (mm: number) => void) {
  const field = (shown: UnitPreferences) => (
    <LengthField
      inputId="site-ground-level"
      label={LABEL}
      valueMm={FIVE_FEET_MM}
      preferences={shown}
      onCommitMm={onCommitMm}
    />
  )
  const { rerender } = render(field(preferences))
  return { changeUnitsTo: (next: UnitPreferences) => rerender(field(next)) }
}

function pressedUnit() {
  const picker = screen.getByRole('group', { name: `${LABEL} unit` })
  return within(picker)
    .getAllByRole('button')
    .filter((button) => button.getAttribute('aria-pressed') === 'true')
    .map((button) => button.textContent)
}

function unitButton(name: string) {
  const picker = screen.getByRole('group', { name: `${LABEL} unit` })
  return within(picker).getByRole('button', { name })
}

afterEach(cleanup)

describe('LengthField after the project units change', () => {
  it('stores a typed value in meters after an imperial project switches to metric', async () => {
    const onCommitMm = vi.fn()
    const user = userEvent.setup()
    const { changeUnitsTo } = renderFollowingUnits(DEFAULT_IMPERIAL_PREFERENCES, onCommitMm)

    changeUnitsTo(DEFAULT_METRIC_PREFERENCES)
    const input = screen.getByLabelText(LABEL)
    await user.clear(input)
    await user.type(input, '3{Enter}')

    expect(onCommitMm).toHaveBeenCalledWith(3000)
  })

  it('stores a typed value in feet after a metric project switches to imperial', async () => {
    const onCommitMm = vi.fn()
    const user = userEvent.setup()
    const { changeUnitsTo } = renderFollowingUnits(DEFAULT_METRIC_PREFERENCES, onCommitMm)

    changeUnitsTo(DEFAULT_IMPERIAL_PREFERENCES)
    const input = screen.getByLabelText(LABEL)
    await user.clear(input)
    await user.type(input, '3{Enter}')

    expect(onCommitMm).toHaveBeenCalledWith(914.4)
  })

  it('shows the stored value in meters after an imperial project switches to metric', () => {
    const { changeUnitsTo } = renderFollowingUnits(DEFAULT_IMPERIAL_PREFERENCES, vi.fn())
    expect(screen.getByLabelText(LABEL)).toHaveValue('5')

    changeUnitsTo(DEFAULT_METRIC_PREFERENCES)

    expect(screen.getByLabelText(LABEL)).toHaveValue('1.524')
    expect(pressedUnit()).toEqual(['m'])
  })

  it('shows the stored value in feet after a metric project switches to imperial', () => {
    const { changeUnitsTo } = renderFollowingUnits(DEFAULT_METRIC_PREFERENCES, vi.fn())
    expect(screen.getByLabelText(LABEL)).toHaveValue('1.524')

    changeUnitsTo(DEFAULT_IMPERIAL_PREFERENCES)

    expect(screen.getByLabelText(LABEL)).toHaveValue('5')
    expect(pressedUnit()).toEqual(['ft'])
  })

  it('drops the invalid mark and sends nothing on blur when the units change after a rejected entry', async () => {
    const onCommitMm = vi.fn()
    const user = userEvent.setup()
    const { changeUnitsTo } = renderFollowingUnits(DEFAULT_IMPERIAL_PREFERENCES, onCommitMm)
    const input = screen.getByLabelText(LABEL)

    await user.clear(input)
    await user.type(input, 'abc{Enter}')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    changeUnitsTo(DEFAULT_METRIC_PREFERENCES)
    await user.tab()

    expect(input).not.toHaveAttribute('aria-invalid')
    expect(input).toHaveValue('1.524')
    expect(onCommitMm).not.toHaveBeenCalled()
  })

  it('returns to the default unit of the system after a picked unit and a round trip of the units', async () => {
    const user = userEvent.setup()
    const { changeUnitsTo } = renderFollowingUnits(DEFAULT_METRIC_PREFERENCES, vi.fn())

    await user.click(unitButton('cm'))
    expect(pressedUnit()).toEqual(['cm'])
    changeUnitsTo(DEFAULT_IMPERIAL_PREFERENCES)
    expect(pressedUnit()).toEqual(['ft'])
    changeUnitsTo(DEFAULT_METRIC_PREFERENCES)

    expect(pressedUnit()).toEqual(['m'])
    expect(screen.getByLabelText(LABEL)).toHaveValue('1.524')
  })
})

describe('LengthField after the entry unit is picked', () => {
  it('drops the invalid mark when a unit is picked after a rejected entry', async () => {
    const user = userEvent.setup()
    renderFollowingUnits(DEFAULT_METRIC_PREFERENCES, vi.fn())
    const input = screen.getByLabelText(LABEL)

    await user.clear(input)
    await user.type(input, 'abc{Enter}')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    await user.click(unitButton('cm'))

    expect(input).not.toHaveAttribute('aria-invalid')
  })

  it('commits the typed length when focus leaves the field after a unit was picked over it', async () => {
    const onCommitMm = vi.fn()
    const user = userEvent.setup()
    renderFollowingUnits(DEFAULT_METRIC_PREFERENCES, onCommitMm)
    const input = screen.getByLabelText(LABEL)

    await user.clear(input)
    await user.type(input, '2')
    await user.click(unitButton('cm'))
    await user.click(input)
    await user.tab()

    expect(onCommitMm.mock.calls).toEqual([[2000]])
  })

  it('forgets the typed length when the units change after a unit was picked over it', async () => {
    const onCommitMm = vi.fn()
    const user = userEvent.setup()
    const { changeUnitsTo } = renderFollowingUnits(DEFAULT_METRIC_PREFERENCES, onCommitMm)
    const input = screen.getByLabelText(LABEL)

    await user.clear(input)
    await user.type(input, '2')
    await user.click(unitButton('cm'))
    expect(input).toHaveValue('200')
    changeUnitsTo(DEFAULT_IMPERIAL_PREFERENCES)
    expect(input).toHaveValue('5')
    expect(input).toHaveFocus()
    await user.keyboard('{Enter}')
    await user.tab()

    expect(onCommitMm).not.toHaveBeenCalled()
  })
})
