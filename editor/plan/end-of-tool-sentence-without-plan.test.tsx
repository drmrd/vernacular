import { act, cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  ActiveFloorProvider,
  EditorSessionProvider,
  SelectionProvider,
  createActiveFloorStore,
  createSelectionStore,
} from '../../bridge'
import { createChimney, createEmptyProject, createFloor } from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { createEditorSession } from '../../session/testing'
import { ThemeProvider } from '../design-system'
import { NotificationProvider } from '../design-system/notifications/use-notifications'
import { liveRegionText, press } from '../elements/chimney/chimney-tool-test-support'
import { ShellProviders } from '../shell/shell-providers'
import { ActiveToolProvider } from '../tools/active-tool-provider'
import { EditLayerProvider } from '../tools/edit-layer-provider'
import { recordingContext } from './draw-plan-test-fixtures'
import { PlanView } from './plan-view'

const GROUND = 'ground'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function houseWithAStack() {
  const project = createEmptyProject({
    name: 'House',
    period: 'victorian',
    units: 'metric',
    appVersion: '0.0.0',
  })
  return {
    ...project,
    floors: [createFloor('Ground', { id: GROUND, elevation: 0 })],
    chimneys: [createChimney({ id: 'stack', position: { x: 1000, y: 1000 }, baseFloorId: GROUND })],
  }
}

/** The shell over a house with one stack, whose plan can be taken out of the tree and put back. */
function mountShell() {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    recordingContext().ctx as never,
  )
  const session = createEditorSession(houseWithAStack())
  const selection = createSelectionStore()
  const activeFloor = createActiveFloorStore(GROUND)
  const shell = (planMounted: boolean) => (
    <NotificationProvider>
      <ThemeProvider>
        <EditorSessionProvider session={session}>
          <SelectionProvider store={selection}>
            <ActiveFloorProvider store={activeFloor}>
              <ActiveToolProvider initialTool="select">
                <EditLayerProvider>
                  <ShellProviders>{planMounted ? <PlanView /> : null}</ShellProviders>
                </EditLayerProvider>
              </ActiveToolProvider>
            </ActiveFloorProvider>
          </SelectionProvider>
        </EditorSessionProvider>
      </ThemeProvider>
    </NotificationProvider>
  )
  const view = render(shell(true))
  return {
    session,
    selection,
    takePlanOut: () => view.rerender(shell(false)),
    putPlanBack: () => view.rerender(shell(true)),
  }
}

describe('a tool sentence under Select ends in the shell, with no plan mounted', () => {
  it('does not come back when the plan returns after an undo made while it was out of the tree', async () => {
    const shell = mountShell()
    act(() => shell.selection.select(elementRefOf('chimney:stack')))
    await press('r')
    expect(liveRegionText()).toBe('Angle 90 degrees')

    shell.takePlanOut()
    act(() => shell.session.undo())
    shell.putPlanBack()

    expect(liveRegionText()).toMatch(/^Selected Chimney/)
  })
})
