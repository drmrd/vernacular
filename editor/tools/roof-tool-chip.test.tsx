import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import {
  ActiveFloorProvider,
  createActiveFloorStore,
  createSelectionStore,
  EditorSessionProvider,
  SelectionProvider,
} from '../../bridge'
import { createEmptyProject, createFloor } from '../../core'
import { createEditorSession } from '../../session/testing'
import { ThemeProvider } from '../design-system'
import { NotificationProvider } from '../design-system/notifications/use-notifications'
import { PlanView } from '../plan/plan-view'
import { ShellProviders } from '../shell/shell-providers'
import { ActiveToolProvider } from './active-tool-provider'
import { EditLayerProvider } from './edit-layer-provider'
import { ToolsPanel } from './tools-panel'
import { useActiveToolLabel } from './use-active-tool-label'

function StatusBarLabel() {
  return <output aria-label="Active tool">{useActiveToolLabel()}</output>
}

function renderEditorWithBuiltInTools(): void {
  const project = createEmptyProject({
    name: 'House',
    period: 'modern',
    units: 'metric',
    appVersion: '0.0.0',
  })
  project.floors = [createFloor('Ground', { id: 'ground' })]
  const activeFloor = createActiveFloorStore()
  activeFloor.setActiveFloorId('ground')
  render(
    <NotificationProvider>
      <ThemeProvider>
        <EditorSessionProvider session={createEditorSession(project)}>
          <SelectionProvider store={createSelectionStore()}>
            <ActiveFloorProvider store={activeFloor}>
              <ActiveToolProvider>
                <EditLayerProvider>
                  <ShellProviders>
                    <ToolsPanel />
                    <PlanView />
                    <StatusBarLabel />
                  </ShellProviders>
                </EditLayerProvider>
              </ActiveToolProvider>
            </ActiveFloorProvider>
          </SelectionProvider>
        </EditorSessionProvider>
      </ThemeProvider>
    </NotificationProvider>,
  )
}

function drawChipNames(): string[] {
  const section = screen.getByText('Draw').closest('section') as HTMLElement
  return within(section)
    .getAllByRole('radio')
    .map((radio) => radio.textContent ?? '')
}

describe('the Roof chip', () => {
  it('sits in the Draw group after the Opening chips', () => {
    renderEditorWithBuiltInTools()

    expect(drawChipNames()).toEqual(['Wall', 'Door', 'Window', 'Roof'])
  })

  it('checks once chosen, sets the plan cursor, and names the tool in the status bar', async () => {
    renderEditorWithBuiltInTools()
    const roof = screen.getByRole('radio', { name: 'Roof' })

    await userEvent.click(roof)

    expect(roof).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByLabelText('Floor plan').style.cursor).toBe('crosshair')
    expect(screen.getByLabelText('Active tool')).toHaveTextContent('Roof')
  })
})
