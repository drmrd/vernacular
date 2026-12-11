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
