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
})
