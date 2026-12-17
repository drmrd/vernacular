import { render, screen } from '@testing-library/react'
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
import { ShellProviders } from '../shell/shell-providers'
import { ActiveToolProvider } from '../tools/active-tool-provider'
import { BUILTIN_TOOLS } from '../tools/builtin-tools'
import { EditLayerProvider } from '../tools/edit-layer-provider'
import { createToolRegistry, type ToolEntry } from '../tools/tool-entry'
import { ToolRegistryProvider } from '../tools/tool-registry-context'
import { PlanView } from './plan-view'

const STAMP: ToolEntry = { id: 'test-stamp', label: 'Stamp', cursor: 'crosshair' }

function renderPlanWithStampActive(): void {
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
              <ToolRegistryProvider registry={createToolRegistry([...BUILTIN_TOOLS.tools, STAMP])}>
                <ActiveToolProvider initialTool="test-stamp">
                  <EditLayerProvider>
                    <ShellProviders>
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

describe('PlanView cursor', () => {
  it('shows the cursor of the active tool entry from the registry on the canvas', () => {
    renderPlanWithStampActive()

    expect(screen.getByLabelText('Floor plan').style.cursor).toBe('crosshair')
  })
})
