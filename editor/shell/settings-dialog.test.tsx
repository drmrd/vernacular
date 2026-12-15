import { describe, it, expect, afterEach, vi } from 'vitest'
import type { ReactNode } from 'react'
import { render, screen, cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  EnvironmentSessionProvider,
  SettingsProvider,
  createEnvironmentSessionStore,
  useEnvironmentSession,
} from '../../bridge'
import { useQualitySettings } from '../../bridge/react/use-quality-settings'
import { QUALITY_SETTING } from '../../bridge/react/quality-setting'
import { DEFAULT_ENVIRONMENT_STATE, type ViewStyle } from '../../core'
import { createSettingsService, type SettingsService } from '../../session'
import { InMemorySettingsPort } from '../../session/testing'
import type { CommandContext, EditorCommand } from '../commands/command'
import { useKeybindings } from '../commands/use-keybindings'
import { OPEN_IN_DRAFTING_SETTING } from '../environment/open-in-drafting-setting'
import { ThemeProvider } from '../design-system'
import { SettingsDialog } from './settings-dialog'

// The render backend is a device fact; the quality tests run on a WebGPU device so that the
// automatic level is full and a pinned plain level is a visible change.
vi.mock('../../engine', () => ({ detectRenderBackend: () => 'webgpu' }))

afterEach(cleanup)

const CHOICE = 'Open the 3D view in drafting'

function serviceHolding(stored: boolean | undefined): SettingsService {
  const port = new InMemorySettingsPort()
  if (stored !== undefined) {
    port.write(OPEN_IN_DRAFTING_SETTING.name, stored)
  }
  return createSettingsService(port)
}

/** Wraps `children` in the settings and theme providers that the shell stacks around the dialog. */
function Providers({ service, children }: { service: SettingsService; children: ReactNode }) {
  return (
    <SettingsProvider service={service}>
      <ThemeProvider defaultChoice="light">{children}</ThemeProvider>
    </SettingsProvider>
  )
}

function renderDialog(service: SettingsService, onClose: () => void = () => {}) {
  return render(
    <Providers service={service}>
      <SettingsDialog open onClose={onClose} />
    </Providers>,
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
      <Providers service={serviceHolding(undefined)}>
        <SettingsDialog open={false} onClose={() => {}} />
      </Providers>,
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

  it('offers the Light, Dark, and System theme choices, and a choice there changes the theme', async () => {
    const user = userEvent.setup()
    const { container } = renderDialog(serviceHolding(undefined))
    const dialog = screen.getByRole('dialog', { name: 'Settings' })
    const themeGroup = within(dialog).getByRole('group', { name: /theme/i })
    for (const name of [/^light$/i, /^dark$/i, /^system$/i]) {
      expect(within(themeGroup).getByRole('button', { name })).toBeInTheDocument()
    }
    expect(container.querySelector('[data-theme="light"]')).not.toBeNull()

    await user.click(within(themeGroup).getByRole('button', { name: /^dark$/i }))

    expect(container.querySelector('[data-theme="dark"]')).not.toBeNull()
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
      <Providers service={serviceHolding(undefined)}>
        <EnvironmentSessionProvider store={environment}>
          <StyleProbe />
          <SettingsDialog open onClose={() => {}} />
        </EnvironmentSessionProvider>
      </Providers>,
    )
    await user.click(screen.getByRole('checkbox', { name: CHOICE }))

    expect(style).toBe('daylight')
  })
})

describe('SettingsDialog focus, modality, and closing', () => {
  it('opens with focus inside the dialog and keeps Tab inside it', async () => {
    const user = userEvent.setup()
    render(
      <Providers service={serviceHolding(undefined)}>
        <button type="button">Behind</button>
        <SettingsDialog open onClose={() => {}} />
      </Providers>,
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
      <Providers service={serviceHolding(undefined)}>
        <EscapeBehind />
        <SettingsDialog open onClose={onClose} />
      </Providers>,
    )

    await user.keyboard('{Escape}')

    expect(onClose).toHaveBeenCalledOnce()
    expect(runEscapeCommand).not.toHaveBeenCalled()
  })
})

describe('SettingsDialog 3D quality choice', () => {
  function qualityGroup() {
    const dialog = screen.getByRole('dialog', { name: 'Settings' })
    return within(dialog).getByRole('radiogroup', { name: '3D quality' })
  }

  it('offers Automatic, Full, and Plain as the 3D quality choices', () => {
    renderDialog(serviceHolding(undefined))

    for (const name of ['Automatic', 'Full', 'Plain']) {
      expect(within(qualityGroup()).getByRole('radio', { name })).toBeInTheDocument()
    }
  })

  it('explains what Automatic chooses in the description of the 3D quality choices', () => {
    renderDialog(serviceHolding(undefined))

    expect(qualityGroup()).toHaveAccessibleDescription(
      'Automatic uses Full where the browser supports WebGPU and Plain otherwise.',
    )
  })

  it('checks the choice that matches the stored quality', () => {
    const service = serviceHolding(undefined)
    service.set(QUALITY_SETTING, 'full')
    renderDialog(service)

    expect(within(qualityGroup()).getByRole('radio', { name: 'Full' })).toBeChecked()
    expect(within(qualityGroup()).getByRole('radio', { name: 'Plain' })).not.toBeChecked()
  })

  it('checks Automatic while no quality is stored', () => {
    renderDialog(serviceHolding(undefined))

    expect(within(qualityGroup()).getByRole('radio', { name: 'Automatic' })).toBeChecked()
  })

  it('stores plain, and a reader of the setting sees it without a remount, when Plain is chosen', async () => {
    const user = userEvent.setup()
    const service = serviceHolding(undefined)
    let maxPixelRatio: number | undefined
    function QualityProbe() {
      maxPixelRatio = useQualitySettings().maxPixelRatio
      return null
    }
    render(
      <Providers service={service}>
        <QualityProbe />
        <SettingsDialog open onClose={() => {}} />
      </Providers>,
    )
    expect(maxPixelRatio).toBeUndefined()

    await user.click(within(qualityGroup()).getByRole('radio', { name: 'Plain' }))

    expect(service.get(QUALITY_SETTING)).toBe('plain')
    expect(maxPixelRatio).toBeDefined()
  })
})
