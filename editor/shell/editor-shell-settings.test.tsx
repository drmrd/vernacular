import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { screen, cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderEditorShell } from './editor-shell-test-support'
import { InMemorySettingsPort } from '../../session/testing'
import { createSettingsService, type SettingsService } from '../../session'
import { OPEN_IN_DRAFTING_SETTING } from '../environment/open-in-drafting-setting'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function renderShell(service: SettingsService) {
  renderEditorShell({ settingsService: service })
}

function settingsButton() {
  return within(screen.getByRole('banner')).getByRole('button', { name: 'Settings' })
}

describe('EditorShell Settings', () => {
  beforeEach(() => {
    vi.stubGlobal('navigator', {})
  })

  it('opens the Settings dialog from a header button', async () => {
    const user = userEvent.setup()
    renderShell(createSettingsService(new InMemorySettingsPort()))
    expect(screen.queryByRole('dialog', { name: 'Settings' })).toBeNull()

    await user.click(settingsButton())

    expect(screen.getByRole('dialog', { name: 'Settings' })).toBeInTheDocument()
  })

  it('opens the Settings dialog from the command palette', async () => {
    const user = userEvent.setup()
    renderShell(createSettingsService(new InMemorySettingsPort()))

    await user.keyboard('{Control>}k{/Control}')
    const palette = screen.getByRole('dialog', { name: 'Command palette' })
    await user.click(within(palette).getByRole('button', { name: 'Settings' }))

    expect(screen.getByRole('dialog', { name: 'Settings' })).toBeInTheDocument()
  })

  it('stores the drafting opening choice made in the dialog', async () => {
    const user = userEvent.setup()
    const service = createSettingsService(new InMemorySettingsPort())
    renderShell(service)

    await user.click(settingsButton())
    await user.click(screen.getByRole('checkbox', { name: 'Open the 3D view in drafting' }))

    expect(service.get(OPEN_IN_DRAFTING_SETTING)).toBe(true)
  })

  it('offers the theme control in the Settings dialog, and a choice there changes the theme', async () => {
    const user = userEvent.setup()
    const { container } = renderEditorShell({
      settingsService: createSettingsService(new InMemorySettingsPort()),
    })

    expect(container.querySelector('[data-theme="dark"]')).toBeNull()

    await user.click(settingsButton())
    const dialog = screen.getByRole('dialog', { name: 'Settings' })
    const themeGroup = within(dialog).getByRole('group', { name: /theme/i })
    expect(within(themeGroup).getByRole('button', { name: /^system$/i })).toBeInTheDocument()
    await user.click(within(themeGroup).getByRole('button', { name: /^dark$/i }))

    expect(container.querySelector('[data-theme="dark"]')).not.toBeNull()
  })

  it('closes the dialog on Escape', async () => {
    const user = userEvent.setup()
    renderShell(createSettingsService(new InMemorySettingsPort()))
    await user.click(settingsButton())

    await user.keyboard('{Escape}')

    expect(screen.queryByRole('dialog', { name: 'Settings' })).toBeNull()
  })

  it('returns focus to the Settings button after Escape closes the dialog', async () => {
    const user = userEvent.setup()
    renderShell(createSettingsService(new InMemorySettingsPort()))
    await user.click(settingsButton())

    await user.keyboard('{Escape}')

    expect(settingsButton()).toHaveFocus()
  })

  it('closes the dialog and returns focus to the Settings button when Close is chosen', async () => {
    const user = userEvent.setup()
    renderShell(createSettingsService(new InMemorySettingsPort()))
    await user.click(settingsButton())

    await user.click(screen.getByRole('button', { name: 'Close' }))

    expect(screen.queryByRole('dialog', { name: 'Settings' })).toBeNull()
    expect(settingsButton()).toHaveFocus()
  })
})
