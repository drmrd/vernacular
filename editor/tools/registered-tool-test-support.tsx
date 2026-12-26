import { fireEvent, render, screen } from '@testing-library/react'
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
import { BUILTIN_TOOLS } from './builtin-tools'
import { EditLayerProvider } from './edit-layer-provider'
import { createToolRegistry, type ToolEntry } from './tool-entry'
import { ToolRegistryProvider } from './tool-registry-context'
import { ToolsPanel } from './tools-panel'

/**
 * The tools panel and the plan view over the built-in tools plus one extra entry
 * registered only by the caller, the way a new tool joins the editor.
 */
export function renderEditorWithRegisteredTool(extra: ToolEntry): void {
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
              <ToolRegistryProvider registry={createToolRegistry([...BUILTIN_TOOLS.tools, extra])}>
                <ActiveToolProvider>
                  <EditLayerProvider>
                    <ShellProviders>
                      <ToolsPanel />
                      <PlanView />
                    </ShellProviders>
                  </EditLayerProvider>
                </ActiveToolProvider>
              </ToolRegistryProvider>
            </ActiveFloorProvider>
          </SelectionProvider>
        </EditorSessionProvider>
      </ThemeProvider>
    </NotificationProvider>,
  )
}

/**
 * A primary press on the plan canvas. jsdom has no PointerEvent, so `fireEvent.pointerDown` sends
 * an event without a button; only a MouseEvent carries the button of the press.
 */
export function pressPlan(): void {
  fireEvent(
    screen.getByLabelText('Floor plan'),
    new MouseEvent('pointerdown', { bubbles: true, button: 0 }),
  )
}
