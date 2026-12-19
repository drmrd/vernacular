import { render, screen, within } from '@testing-library/react'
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
import { ActiveToolStatus } from './active-tool-status-test-support'

export function renderEditorWithBuiltInTools(): void {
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
                    <ActiveToolStatus />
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

export function chipNamesInSection(heading: string): string[] {
  const section = screen.getByText(heading).closest('section') as HTMLElement
  return within(section)
    .getAllByRole('radio')
    .map((radio) => radio.textContent ?? '')
}
