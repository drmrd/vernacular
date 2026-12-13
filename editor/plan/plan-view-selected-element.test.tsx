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
import { ShellProviders } from '../shell/shell-providers'
import { ActiveToolProvider } from '../tools/active-tool-provider'
import { EditLayerProvider } from '../tools/edit-layer-provider'
import { recordingContext } from './draw-plan-test-fixtures'
import { PlanView } from './plan-view'
import { DEFAULT_PLAN_PALETTE } from './plan-palette'

const GROUND = 'ground'
const STACK_KEY = 'chimney:stack'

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

/** Mounts the plan on the ground floor and hands back the recorder of its 2D context. */
function mountPlan() {
  const recorder = recordingContext()
  // The recorder stands in for the 2D context jsdom lacks; getContext's overloads need the cast.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(recorder.ctx as never)
  const selection = createSelectionStore()
  render(
    <NotificationProvider>
      <ThemeProvider>
        <EditorSessionProvider session={createEditorSession(houseWithAStack())}>
          <SelectionProvider store={selection}>
            <ActiveFloorProvider store={createActiveFloorStore(GROUND)}>
              <ActiveToolProvider initialTool="select">
                <EditLayerProvider>
                  <ShellProviders>
                    <PlanView />
                  </ShellProviders>
                </EditLayerProvider>
              </ActiveToolProvider>
            </ActiveFloorProvider>
          </SelectionProvider>
        </EditorSessionProvider>
      </ThemeProvider>
    </NotificationProvider>,
  )
  return { recorder, selection }
}

function selectionStrokeCount(recorder: ReturnType<typeof recordingContext>): number {
  return recorder.strokes.filter((stroke) => stroke.style === DEFAULT_PLAN_PALETTE.selection).length
}

describe('the plan view with a chimney stack selected', () => {
  it('strokes the outline of the stack on the drawn floor in the selection color', () => {
    const { recorder, selection } = mountPlan()
    expect(recorder.fills).toContain(DEFAULT_PLAN_PALETTE.poche)
    expect(selectionStrokeCount(recorder)).toBe(0)

    act(() => selection.select(elementRefOf(STACK_KEY)))

    expect(selectionStrokeCount(recorder)).toBe(1)
  })
})
