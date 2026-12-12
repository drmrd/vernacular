import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DEFAULT_ENVIRONMENT_STATE, type Site } from '../../core'
import { EnvironmentPanel } from './environment-panel'

const SITE: Site = {
  latLong: { latitude: 42.36, longitude: -71.06 },
  timezone: 'America/New_York',
}

function renderDraftingPanel() {
  const onEnvironmentChange = vi.fn()
  render(
    <EnvironmentPanel
      site={SITE}
      environment={{ ...DEFAULT_ENVIRONMENT_STATE, style: 'drafting' }}
      onEnvironmentChange={onEnvironmentChange}
    />,
  )
  return onEnvironmentChange
}

const COLOR_CHECK_HINT = 'Drafting already shows paint at its swatch color.'

function panelWithStoredColorCheck(style: 'daylight' | 'drafting', onEnvironmentChange = vi.fn()) {
  return (
    <EnvironmentPanel
      site={SITE}
      environment={{ ...DEFAULT_ENVIRONMENT_STATE, style, colorCheck: true }}
      onEnvironmentChange={onEnvironmentChange}
    />
  )
}

const colorCheckToggle = () => screen.getByRole('button', { name: /color check/i })

const timeOfDay = () => screen.getByRole('slider', { name: /time of day/i })
const cloudCover = () => screen.getByRole('slider', { name: /cloud cover/i })

afterEach(cleanup)

describe('EnvironmentPanel sun controls under drafting swallow changes', () => {
  it('ignores a change to the observation date-and-time input', () => {
    const onEnvironmentChange = renderDraftingPanel()

    fireEvent.change(screen.getByLabelText(/observation date and time/i), {
      target: { value: '2026-12-04T16:00' },
    })

    expect(onEnvironmentChange).not.toHaveBeenCalled()
  })

  it.each([
    ['time of day', timeOfDay, '510'],
    ['cloud cover', cloudCover, '0.6'],
  ])('ignores a change to the %s slider', (_name, find, value) => {
    const onEnvironmentChange = renderDraftingPanel()

    fireEvent.change(find(), { target: { value } })

    expect(onEnvironmentChange).not.toHaveBeenCalled()
  })

  it.each([
    ['time of day', timeOfDay],
    ['cloud cover', cloudCover],
  ])('ignores the arrow key pressed on the focused %s slider', async (_name, find) => {
    const onEnvironmentChange = renderDraftingPanel()
    const user = userEvent.setup()

    find().focus()
    await user.keyboard('{ArrowRight}')

    expect(onEnvironmentChange).not.toHaveBeenCalled()
  })
})

describe('EnvironmentPanel color check under drafting', () => {
  it('disables the toggle, shows it not pressed, and names the hint as its reason', () => {
    render(panelWithStoredColorCheck('drafting'))

    expect(colorCheckToggle()).toHaveAttribute('aria-disabled', 'true')
    expect(colorCheckToggle()).not.toHaveAttribute('disabled')
    expect(colorCheckToggle()).toHaveAttribute('aria-pressed', 'false')
    expect(colorCheckToggle()).toHaveAccessibleDescription(COLOR_CHECK_HINT)
    expect(screen.getByText(COLOR_CHECK_HINT)).toBeVisible()
  })

  it('keeps the toggle focusable', () => {
    render(panelWithStoredColorCheck('drafting'))

    colorCheckToggle().focus()

    expect(colorCheckToggle()).toHaveFocus()
  })

  it('leaves the stored color check unchanged when the toggle is clicked', async () => {
    const onEnvironmentChange = vi.fn()
    render(panelWithStoredColorCheck('drafting', onEnvironmentChange))

    await userEvent.setup().click(colorCheckToggle())

    expect(onEnvironmentChange).not.toHaveBeenCalled()
  })

  it('shows the stored color check again, available, once back in daylight', () => {
    const { rerender } = render(panelWithStoredColorCheck('drafting'))

    rerender(panelWithStoredColorCheck('daylight'))

    expect(colorCheckToggle()).toHaveAttribute('aria-pressed', 'true')
    expect(colorCheckToggle()).not.toHaveAttribute('aria-disabled')
    expect(screen.queryByText(COLOR_CHECK_HINT)).not.toBeInTheDocument()
  })
})
