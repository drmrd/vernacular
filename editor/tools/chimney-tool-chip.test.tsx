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

function periodChipNames(): string[] {
  const section = screen.getByText('Period').closest('section') as HTMLElement
  return within(section)
    .getAllByRole('radio')
    .map((radio) => radio.textContent ?? '')
}

describe('the Chimney chip', () => {
  it('sits in the Period group between Fireplace and Stairs', () => {
    renderEditorWithBuiltInTools()

    expect(periodChipNames()).toEqual(['Fireplace', 'Chimney', 'Stairs'])
  })

  it('is the only radio named Chimney', () => {
    renderEditorWithBuiltInTools()

    expect(screen.getAllByRole('radio', { name: 'Chimney' })).toHaveLength(1)
  })

  it('is available, where the Fireplace chip is still planned', () => {
    renderEditorWithBuiltInTools()
    const chimney = screen.getByRole('radio', { name: 'Chimney' })

    expect(chimney).not.toHaveAttribute('aria-disabled', 'true')
    expect(chimney.getAttribute('title') ?? '').not.toMatch(/planned/i)
    expect(screen.getByRole('radio', { name: 'Fireplace' })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
  })

  it('checks once chosen, sets the plan cursor, and names the tool in the status bar', async () => {
    renderEditorWithBuiltInTools()
    const chimney = screen.getByRole('radio', { name: 'Chimney' })

    await userEvent.click(chimney)

    expect(chimney).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByLabelText('Floor plan').style.cursor).toBe('crosshair')
    expect(screen.getByLabelText('Active tool')).toHaveTextContent('Chimney')
  })
})
