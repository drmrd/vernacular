import { fireEvent, render, screen } from '@testing-library/react'
import { useMemo, useRef, useState } from 'react'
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
import { useActiveTool } from '../tools/active-tool-context'
import { ActiveToolProvider } from '../tools/active-tool-provider'
import { BUILTIN_TOOLS } from '../tools/builtin-tools'
import { EditLayerProvider } from '../tools/edit-layer-provider'
import { createToolRegistry, type ToolEntry } from '../tools/tool-entry'
import { ToolRegistryProvider } from '../tools/tool-registry-context'
import type { ToolId } from '../tools/tool-types'
import { PlanView } from './plan-view'

function renderPlanWithTools(extraTools: readonly ToolEntry[], initialTool: ToolId): void {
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
              <ToolRegistryProvider
                registry={createToolRegistry([...BUILTIN_TOOLS.tools, ...extraTools])}
              >
                <ActiveToolProvider initialTool={initialTool}>
                  <EditLayerProvider>
                    <ShellProviders>
                      <ToolSwitcher />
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

function ToolSwitcher() {
  const { setTool } = useActiveTool()
  return (
    <button type="button" onClick={() => setTool('hooks-ref-memo')}>
      Switch tool
    </button>
  )
}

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
  renderPlanWithTools([stamp], initialTool)
  return { onPointerDown }
}

// jsdom has no PointerEvent, so only a MouseEvent carries the button of the press.
function pressPlan(): void {
  fireEvent(
    screen.getByLabelText('Floor plan'),
    new MouseEvent('pointerdown', { bubbles: true, button: 0 }),
  )
}

describe('PlanView active tool pointer handlers', () => {
  it('routes a canvas press to the pointer handlers of the active registered tool', () => {
    const { onPointerDown } = renderPlanWithStampRegistered('test-stamp')

    pressPlan()

    expect(onPointerDown).toHaveBeenCalledTimes(1)
  })

  it('does not route a canvas press to a registered tool that is not active', () => {
    const { onPointerDown } = renderPlanWithStampRegistered('select')

    pressPlan()

    expect(onPointerDown).not.toHaveBeenCalled()
  })

  it('remounts the pointer host on a tool switch so tools with different hook orders both work', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const firstDown = vi.fn()
    const secondDown = vi.fn()
    const useStateTool: ToolEntry = {
      id: 'hooks-state',
      label: 'State tool',
      cursor: 'crosshair',
      usePointerHandlers: () => {
        useState(0)
        return { onPointerDown: firstDown }
      },
    }
    const useRefMemoTool: ToolEntry = {
      id: 'hooks-ref-memo',
      label: 'Ref memo tool',
      cursor: 'crosshair',
      usePointerHandlers: () => {
        useRef(0)
        const handlers = useMemo(() => ({ onPointerDown: secondDown }), [])
        return handlers
      },
    }
    renderPlanWithTools([useStateTool, useRefMemoTool], 'hooks-state')

    fireEvent.click(screen.getByRole('button', { name: 'Switch tool' }))
    pressPlan()

    expect(secondDown).toHaveBeenCalledTimes(1)
    expect(firstDown).not.toHaveBeenCalled()
    const hookComplaints = consoleError.mock.calls.filter((call) => /hook/i.test(String(call[0])))
    expect(hookComplaints).toEqual([])
    consoleError.mockRestore()
  })
})
