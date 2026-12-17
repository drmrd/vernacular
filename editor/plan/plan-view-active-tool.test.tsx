import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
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
import type { ToolId } from '../tools/tool-types'
import { PlanView } from './plan-view'

function renderPlanWithStampRegistered(initialTool: ToolId): {
  readonly onPointerDown: () => void
} {
  const onPointerDown = vi.fn()
  const stamp: ToolEntry = {
    id: 'test-stamp',
    label: 'Stamp',
    cursor: 'crosshair',
    usePointerHandlers: () => ({ onPointerDown }),
  }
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
              <ToolRegistryProvider registry={createToolRegistry([...BUILTIN_TOOLS.tools, stamp])}>
                <ActiveToolProvider initialTool={initialTool}>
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
  return { onPointerDown }
}

describe('PlanView active tool pointer handlers', () => {
  it('routes a canvas press to the pointer handlers of the active registered tool', () => {
    const { onPointerDown } = renderPlanWithStampRegistered('test-stamp')

    fireEvent.pointerDown(screen.getByLabelText('Floor plan'))

    expect(onPointerDown).toHaveBeenCalledTimes(1)
  })

  it('does not route a canvas press to a registered tool that is not active', () => {
    const { onPointerDown } = renderPlanWithStampRegistered('select')

    fireEvent.pointerDown(screen.getByLabelText('Floor plan'))

    expect(onPointerDown).not.toHaveBeenCalled()
  })
})
