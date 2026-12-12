import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { EnvironmentState } from '../../core'
import { createEnvironmentSessionStore } from '../environment/environment-session-store'
import { EnvironmentSessionProvider } from './environment-session-provider'
import { ViewStyleControl } from './view-style-control'

afterEach(cleanup)

const overcastAfternoonInDaylight: EnvironmentState = {
  style: 'daylight',
  observedAt: { date: '2026-12-04', minutesSinceMidnight: 960 },
  cloudCover: 0.6,
  colorCheck: true,
}

function renderControl(opening: EnvironmentState) {
  const store = createEnvironmentSessionStore(opening)
  render(
    <EnvironmentSessionProvider store={store}>
      <ViewStyleControl />
    </EnvironmentSessionProvider>,
  )
  return store
}

describe('ViewStyleControl', () => {
  it('offers Daylight and Drafting in a group named View style, pressing the current style', () => {
    renderControl(overcastAfternoonInDaylight)

    const group = screen.getByRole('group', { name: 'View style' })

    expect(within(group).getByRole('button', { name: 'Daylight' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(within(group).getByRole('button', { name: 'Drafting' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  })

  it('switches the session to drafting and keeps the time, the cloud cover, and the color check', async () => {
    const store = renderControl(overcastAfternoonInDaylight)

    await userEvent.click(screen.getByRole('button', { name: 'Drafting' }))

    expect(store.getEnvironment()).toEqual({ ...overcastAfternoonInDaylight, style: 'drafting' })
    expect(screen.getByRole('button', { name: 'Drafting' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Daylight' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  })

  it('changes nothing when the pressed style is clicked again', async () => {
    const store = renderControl(overcastAfternoonInDaylight)
    const before = store.getEnvironment()

    await userEvent.click(screen.getByRole('button', { name: 'Daylight' }))

    expect(store.getEnvironment()).toBe(before)
  })
})
