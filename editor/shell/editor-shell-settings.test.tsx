import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { EditorShell } from './editor-shell'
import { ActiveToolProvider } from '../tools/active-tool-provider'
import { EditLayerProvider } from '../tools/edit-layer-provider'
import {
  ActiveFloorProvider,
  EditorSessionProvider,
  SelectionProvider,
  SettingsProvider,
  createActiveFloorStore,
  createSelectionStore,
} from '../../bridge'
import { createEditorSession, InMemorySettingsPort } from '../../session/testing'
import { createSettingsService, type SettingsService } from '../../session'
import { createEmptyProject, createFloor } from '../../core'
import { ThemeProvider } from '../design-system'
import { NotificationProvider } from '../design-system/notifications/use-notifications'
import { OPEN_IN_DRAFTING_SETTING } from '../environment/open-in-drafting-setting'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function renderShell(service: SettingsService) {
  const project = createEmptyProject({
    name: 'Test',
    units: 'imperial',
    period: 'modern',
    appVersion: '0.0.0',
  })
  project.floors = [createFloor('Ground', { id: 'g' })]
  const session = createEditorSession(project)
  render(
    <SettingsProvider service={service}>
      <NotificationProvider>
        <ThemeProvider>
          <EditorSessionProvider session={session}>
            <SelectionProvider store={createSelectionStore()}>
              <ActiveFloorProvider store={createActiveFloorStore('g')}>
                <ActiveToolProvider>
                  <EditLayerProvider>
                    <EditorShell saveStatus="idle" />
                  </EditLayerProvider>
                </ActiveToolProvider>
              </ActiveFloorProvider>
            </SelectionProvider>
          </EditorSessionProvider>
        </ThemeProvider>
      </NotificationProvider>
    </SettingsProvider>,
  )
}

describe('EditorShell Settings', () => {
  it('opens the Settings dialog from a header button', async () => {
    vi.stubGlobal('navigator', {})
    const user = userEvent.setup()
    renderShell(createSettingsService(new InMemorySettingsPort()))
    expect(screen.queryByRole('dialog', { name: 'Settings' })).toBeNull()

    await user.click(within(screen.getByRole('banner')).getByRole('button', { name: 'Settings' }))

    expect(screen.getByRole('dialog', { name: 'Settings' })).toBeInTheDocument()
  })

  it('opens the Settings dialog from the command palette', async () => {
    vi.stubGlobal('navigator', {})
    const user = userEvent.setup()
    renderShell(createSettingsService(new InMemorySettingsPort()))

    await user.keyboard('{Control>}k{/Control}')
    const palette = screen.getByRole('dialog', { name: 'Command palette' })
    await user.click(within(palette).getByRole('button', { name: 'Settings' }))

    expect(screen.getByRole('dialog', { name: 'Settings' })).toBeInTheDocument()
  })

  it('stores the drafting opening choice made in the dialog', async () => {
    vi.stubGlobal('navigator', {})
    const user = userEvent.setup()
    const service = createSettingsService(new InMemorySettingsPort())
    renderShell(service)

    await user.click(within(screen.getByRole('banner')).getByRole('button', { name: 'Settings' }))
    await user.click(screen.getByRole('checkbox', { name: 'Open the 3D view in drafting' }))

    expect(service.get(OPEN_IN_DRAFTING_SETTING)).toBe(true)
  })

  it('closes the dialog on Escape', async () => {
    vi.stubGlobal('navigator', {})
    const user = userEvent.setup()
    renderShell(createSettingsService(new InMemorySettingsPort()))
    await user.click(within(screen.getByRole('banner')).getByRole('button', { name: 'Settings' }))

    await user.keyboard('{Escape}')

    expect(screen.queryByRole('dialog', { name: 'Settings' })).toBeNull()
  })
})
