import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { DEFAULT_ENVIRONMENT_STATE, type ViewStyle } from '../../core'
import {
  createEnvironmentSessionStore,
  EnvironmentSessionProvider,
  type EnvironmentSessionStore,
} from '../index'
import { SceneDisplayOptions } from './scene-display-options'

afterEach(cleanup)

const DRAFTING_REASON = 'Drafting always shows surface edges'

function environmentStoreInStyle(style: ViewStyle): EnvironmentSessionStore {
  return createEnvironmentSessionStore({ ...DEFAULT_ENVIRONMENT_STATE, style })
}

function setStyle(store: EnvironmentSessionStore, style: ViewStyle): void {
  act(() => store.setEnvironment({ ...store.getEnvironment(), style }))
}

function displayOptions(store: EnvironmentSessionStore, edgeOverlay: boolean, onToggle = vi.fn()) {
  return (
    <EnvironmentSessionProvider store={store}>
      <SceneDisplayOptions edgeOverlay={edgeOverlay} onToggleEdgeOverlay={onToggle} />
    </EnvironmentSessionProvider>
  )
}

function surfaceEdgesButton(): HTMLElement {
  return screen.getByRole('button', { name: 'Surface edges' })
}

describe('SceneDisplayOptions surface edges in drafting', () => {
  it('shows the toggle pressed even when the user has the overlay off', () => {
    render(displayOptions(environmentStoreInStyle('drafting'), false))

    expect(surfaceEdgesButton()).toHaveAttribute('aria-pressed', 'true')
  })

  it('marks the toggle unavailable, focusable, and gives the reason for the drafting rule', () => {
    render(displayOptions(environmentStoreInStyle('drafting'), false))

    const button = surfaceEdgesButton()
    expect(button).toHaveAttribute('aria-disabled', 'true')
    expect(button).not.toHaveAttribute('disabled')
    button.focus()
    expect(button).toHaveFocus()
    expect(button).toHaveAccessibleDescription(DRAFTING_REASON)
  })

  it('leaves the user choice alone when the unavailable toggle is clicked', async () => {
    const onToggle = vi.fn()
    render(displayOptions(environmentStoreInStyle('drafting'), false, onToggle))

    await userEvent.click(surfaceEdgesButton())

    expect(onToggle).not.toHaveBeenCalled()
  })
})

describe('SceneDisplayOptions surface edges in daylight', () => {
  it('shows the toggle live, with no reason, and not pressed while the user has the overlay off', () => {
    render(displayOptions(environmentStoreInStyle('daylight'), false))

    const button = surfaceEdgesButton()
    expect(button).toHaveAttribute('aria-pressed', 'false')
    expect(button).not.toHaveAttribute('aria-disabled')
    expect(button).toHaveAccessibleDescription('')
  })

  it('shows the toggle pressed while the user has the overlay on', () => {
    render(displayOptions(environmentStoreInStyle('daylight'), true))

    expect(surfaceEdgesButton()).toHaveAttribute('aria-pressed', 'true')
  })

  it('asks to flip the overlay when the live toggle is clicked', async () => {
    const onToggle = vi.fn()
    render(displayOptions(environmentStoreInStyle('daylight'), false, onToggle))

    await userEvent.click(surfaceEdgesButton())

    expect(onToggle).toHaveBeenCalledTimes(1)
  })
})

describe('SceneDisplayOptions when the view style changes', () => {
  it('shows the value the user last chose in daylight once the view returns from drafting', () => {
    const store = environmentStoreInStyle('daylight')
    render(displayOptions(store, false))
    expect(surfaceEdgesButton()).toHaveAttribute('aria-pressed', 'false')

    setStyle(store, 'drafting')
    expect(surfaceEdgesButton()).toHaveAttribute('aria-pressed', 'true')

    setStyle(store, 'daylight')
    expect(surfaceEdgesButton()).toHaveAttribute('aria-pressed', 'false')
    expect(surfaceEdgesButton()).not.toHaveAttribute('aria-disabled')
  })
})
