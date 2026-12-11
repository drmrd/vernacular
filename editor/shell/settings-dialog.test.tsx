import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  EnvironmentSessionProvider,
  SettingsProvider,
  createEnvironmentSessionStore,
  useEnvironmentSession,
} from '../../bridge'
import { DEFAULT_ENVIRONMENT_STATE, type ViewStyle } from '../../core'
import { createSettingsService, type SettingsService } from '../../session'
import { InMemorySettingsPort } from '../../session/testing'
import type { CommandContext, EditorCommand } from '../commands/command'
import { useKeybindings } from '../commands/use-keybindings'
import { OPEN_IN_DRAFTING_SETTING } from '../environment/open-in-drafting-setting'
import { SettingsDialog } from './settings-dialog'

afterEach(cleanup)

const CHOICE = 'Open the 3D view in drafting'

function serviceHolding(stored: boolean | undefined): SettingsService {
  const port = new InMemorySettingsPort()
  if (stored !== undefined) {
    port.write(OPEN_IN_DRAFTING_SETTING.name, stored)
  }
  return createSettingsService(port)
}

function renderDialog(service: SettingsService, onClose: () => void = () => {}) {
  render(
    <SettingsProvider service={service}>
      <SettingsDialog open onClose={onClose} />
    </SettingsProvider>,
  )
}

describe('SettingsDialog content', () => {
  it('is a modal dialog titled Settings', () => {
    renderDialog(serviceHolding(undefined))

    const dialog = screen.getByRole('dialog', { name: 'Settings' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
  })

  it('renders nothing while closed', () => {
    render(
      <SettingsProvider service={serviceHolding(undefined)}>
        <SettingsDialog open={false} onClose={() => {}} />
      </SettingsProvider>,
    )

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('shows the drafting opening choice unchecked while the device setting is unset', () => {
    renderDialog(serviceHolding(undefined))

    expect(screen.getByRole('checkbox', { name: CHOICE })).not.toBeChecked()
  })

  it('shows the drafting opening choice checked when the device setting is on', () => {
    renderDialog(serviceHolding(true))

    expect(screen.getByRole('checkbox', { name: CHOICE })).toBeChecked()
  })

  it('writes the setting to the settings service when the choice is checked', async () => {
    const user = userEvent.setup()
    const service = serviceHolding(undefined)
    renderDialog(service)

    await user.click(screen.getByRole('checkbox', { name: CHOICE }))

    expect(service.get(OPEN_IN_DRAFTING_SETTING)).toBe(true)
    expect(screen.getByRole('checkbox', { name: CHOICE })).toBeChecked()
  })

  it('writes the setting off again when the choice is unchecked', async () => {
    const user = userEvent.setup()
    const service = serviceHolding(true)
    renderDialog(service)

    await user.click(screen.getByRole('checkbox', { name: CHOICE }))

    expect(service.get(OPEN_IN_DRAFTING_SETTING)).toBe(false)
  })

  it('leaves the style of the open view alone when the choice is checked', async () => {
    const user = userEvent.setup()
    let style: ViewStyle | undefined
    function StyleProbe() {
      style = useEnvironmentSession().environment.style
      return null
    }
    const environment = createEnvironmentSessionStore({
      ...DEFAULT_ENVIRONMENT_STATE,
      style: 'daylight',
    })

    render(
      <SettingsProvider service={serviceHolding(undefined)}>
        <EnvironmentSessionProvider store={environment}>
          <StyleProbe />
          <SettingsDialog open onClose={() => {}} />
        </EnvironmentSessionProvider>
      </SettingsProvider>,
    )
    await user.click(screen.getByRole('checkbox', { name: CHOICE }))

    expect(style).toBe('daylight')
  })
})

describe('SettingsDialog focus, modality, and closing', () => {
  it('opens with focus inside the dialog and keeps Tab inside it', async () => {
    const user = userEvent.setup()
    render(
      <SettingsProvider service={serviceHolding(undefined)}>
        <button type="button">Behind</button>
        <SettingsDialog open onClose={() => {}} />
      </SettingsProvider>,
    )
    const dialog = screen.getByRole('dialog', { name: 'Settings' })
    expect(dialog).toContainElement(document.activeElement as HTMLElement)

    for (let presses = 0; presses < 4; presses += 1) {
      await user.tab()
      expect(dialog).toContainElement(document.activeElement as HTMLElement)
    }
    await user.tab({ shift: true })
    expect(dialog).toContainElement(document.activeElement as HTMLElement)
  })

  it('closes on Escape', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    renderDialog(serviceHolding(undefined), onClose)

    await user.keyboard('{Escape}')

    expect(onClose).toHaveBeenCalledOnce()
  })

  it('calls onClose when Close is chosen', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    renderDialog(serviceHolding(undefined), onClose)

    await user.click(screen.getByRole('button', { name: 'Close' }))

    expect(onClose).toHaveBeenCalledOnce()
  })

  it('answers Escape without running the Escape command bound behind it', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    const runEscapeCommand = vi.fn()
    const escapeCommand: EditorCommand = {
      id: 'clear-selection',
      label: 'clear-selection',
      keybindings: ['Escape'],
      isEnabled: () => true,
      run: runEscapeCommand,
    }
    function EscapeBehind() {
      useKeybindings([escapeCommand], {} as CommandContext)
      return <button type="button">Behind</button>
    }
    render(
      <SettingsProvider service={serviceHolding(undefined)}>
        <EscapeBehind />
        <SettingsDialog open onClose={onClose} />
      </SettingsProvider>,
    )

    await user.keyboard('{Escape}')

    expect(onClose).toHaveBeenCalledOnce()
    expect(runEscapeCommand).not.toHaveBeenCalled()
  })
})
