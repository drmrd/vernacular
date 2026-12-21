import { describe, it, expect, afterEach } from 'vitest'
import { render, cleanup, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ShellProviders } from './shell-providers'
import {
  ActiveFloorProvider,
  EditorSessionProvider,
  SelectionProvider,
  createActiveFloorStore,
  createSelectionStore,
} from '../../bridge'
import { createEditorSession } from '../../session/testing'
import { addRoofs, addWall, createEmptyProject, createFloor, type Project } from '../../core'
import { sampleRoof } from '../../core/roof/roof-samples-test-support'
import { schemaFixture } from '../../core/commands/testing/schema-fixture'
import { FIXTURE_IDS } from '../../core/commands/testing/extensions-fixture'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { ActiveToolProvider } from '../tools/active-tool-provider'
import { EditLayerProvider } from '../tools/edit-layer-provider'
import { ThemeProvider } from '../design-system'
import { NotificationProvider } from '../design-system/notifications/use-notifications'
import { PLAN_HEIGHT, PLAN_WIDTH } from '../plan/plan-scene'
import { useActiveTool, type ToolId } from '../tools/active-tool-context'
import { useViewport, type ViewportValue } from '../plan/viewport-context'
import { worldToScreen } from '../plan/viewport'

afterEach(cleanup)

const FLOOR_ID = 'ground'

// A document whose geometry sits in the positive quadrant, the convention the
// format spec's sample plan uses, opens off-screen under the fixed default
// viewport (ADR-0099's y-up negation maps positive-y content above the canvas).
const FAR_CORNER = { x: 7275, y: 16786 }

function projectWithDrawnWalls(): Project {
  const project = createEmptyProject({
    name: 'Test',
    units: 'imperial',
    period: 'modern',
    appVersion: '0.0.0',
  })
  project.floors = [createFloor('Ground', { id: FLOOR_ID })]
  return project
}

/** Reports the current viewport context value to the caller instead of rendering it. */
function ViewportProbe({ onValue }: { onValue: (value: ViewportValue) => void }) {
  onValue(useViewport())
  return null
}

function renderShellProvidersWithDrawnWalls(
  onValue: (value: ViewportValue) => void,
  drawRoof = false,
) {
  const session = createEditorSession(projectWithDrawnWalls())
  session.dispatch(addWall(FLOOR_ID, { x: 610, y: 610 }, { x: 7275, y: 610 }))
  session.dispatch(addWall(FLOOR_ID, { x: 7275, y: 610 }, FAR_CORNER))
  if (drawRoof) session.dispatch(addRoofs(FLOOR_ID, [sampleRoof()]))
  const selection = createSelectionStore()
  const activeFloor = createActiveFloorStore(FLOOR_ID)

  render(
    <NotificationProvider>
      <ThemeProvider>
        <EditorSessionProvider session={session}>
          <SelectionProvider store={selection}>
            <ActiveFloorProvider store={activeFloor}>
              <ActiveToolProvider>
                <EditLayerProvider>
                  <ShellProviders>
                    <ViewportProbe onValue={onValue} />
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

describe('ShellProviders', () => {
  it('opens the plan viewport framing a document that already has drawn geometry', () => {
    let captured: ViewportValue | undefined
    renderShellProvidersWithDrawnWalls((value) => (captured = value))

    const { viewport } = captured as ViewportValue
    const minCorner = worldToScreen({ x: 610, y: 610 }, viewport)
    const maxCorner = worldToScreen(FAR_CORNER, viewport)

    // Both corners of the drawn geometry land on the plan canvas when the
    // document opens, instead of the origin-cornered default viewport this
    // seam still opens on today.
    expect(minCorner.x).toBeGreaterThanOrEqual(0)
    expect(minCorner.x).toBeLessThanOrEqual(PLAN_WIDTH)
    expect(minCorner.y).toBeGreaterThanOrEqual(0)
    expect(minCorner.y).toBeLessThanOrEqual(PLAN_HEIGHT)
    expect(maxCorner.x).toBeGreaterThanOrEqual(0)
    expect(maxCorner.x).toBeLessThanOrEqual(PLAN_WIDTH)
    expect(maxCorner.y).toBeGreaterThanOrEqual(0)
    expect(maxCorner.y).toBeLessThanOrEqual(PLAN_HEIGHT)
  })

  it('opens the plan viewport framing the eaves of a roof that overhang the walls', () => {
    let captured: ViewportValue | undefined
    renderShellProvidersWithDrawnWalls((value) => (captured = value), true)

    const { viewport } = captured as ViewportValue
    // The sample roof's eave corner lies at (-400, -400), outside every wall.
    const eaveCorner = worldToScreen({ x: -400, y: -400 }, viewport)

    expect(eaveCorner.x).toBeGreaterThanOrEqual(0)
    expect(eaveCorner.x).toBeLessThanOrEqual(PLAN_WIDTH)
    expect(eaveCorner.y).toBeGreaterThanOrEqual(0)
    expect(eaveCorner.y).toBeLessThanOrEqual(PLAN_HEIGHT)
  })
})

describe('ShellProviders keyboard', () => {
  it('deletes a selected stair with the Delete key, through the element kind registry', async () => {
    const session = createEditorSession(schemaFixture())
    const selection = createSelectionStore()
    selection.select(elementRefOf(`stair:${FIXTURE_IDS.spareStair}`))

    render(
      <NotificationProvider>
        <ThemeProvider>
          <EditorSessionProvider session={session}>
            <SelectionProvider store={selection}>
              <ActiveFloorProvider store={createActiveFloorStore(FIXTURE_IDS.groundFloor)}>
                <ActiveToolProvider>
                  <EditLayerProvider>
                    <ShellProviders>{null}</ShellProviders>
                  </EditLayerProvider>
                </ActiveToolProvider>
              </ActiveFloorProvider>
            </SelectionProvider>
          </EditorSessionProvider>
        </ThemeProvider>
      </NotificationProvider>,
    )
    await userEvent.keyboard('{Delete}')

    const stairIds = session.getProject().stairs.map((stair) => stair.id)
    expect(stairIds).not.toContain(FIXTURE_IDS.spareStair)
  })
})

const UPPER_FLOOR_ID = 'upper'
const SELECTED_WALL = elementRefOf('wall:selected-wall')
const OTHER_WALL = elementRefOf('wall:other-wall')

function renderShellProvidersOnTwoFloors() {
  const project = projectWithDrawnWalls()
  project.floors.push(createFloor('Upper', { id: UPPER_FLOOR_ID }))
  const selection = createSelectionStore()
  const activeFloor = createActiveFloorStore(FLOOR_ID)
  render(
    <NotificationProvider>
      <ThemeProvider>
        <EditorSessionProvider session={createEditorSession(project)}>
          <SelectionProvider store={selection}>
            <ActiveFloorProvider store={activeFloor}>
              <ActiveToolProvider>
                <EditLayerProvider>
                  <ShellProviders>{null}</ShellProviders>
                </EditLayerProvider>
              </ActiveToolProvider>
            </ActiveFloorProvider>
          </SelectionProvider>
        </EditorSessionProvider>
      </ThemeProvider>
    </NotificationProvider>,
  )
  selection.select(SELECTED_WALL)
  return { selection, activeFloor }
}

describe('ShellProviders selection across floors', () => {
  it('clears the selection when the active floor changes', () => {
    const { selection, activeFloor } = renderShellProvidersOnTwoFloors()

    act(() => activeFloor.setActiveFloorId(UPPER_FLOOR_ID))

    expect(selection.getSelectedIds().size).toBe(0)
  })

  it('keeps the selection when the floor that is already active is set again', () => {
    const { selection, activeFloor } = renderShellProvidersOnTwoFloors()

    act(() => activeFloor.setActiveFloorId(FLOOR_ID))

    expect(selection.getSelectedIds().size).toBe(1)
  })

  it('keeps a selection made in the same update as the floor change', () => {
    const { selection, activeFloor } = renderShellProvidersOnTwoFloors()

    act(() => {
      activeFloor.setActiveFloorId(UPPER_FLOOR_ID)
      selection.setSelection([OTHER_WALL])
    })

    expect([...selection.getSelectedIds()]).toEqual(['wall:other-wall'])
  })
})

/** Reports the active-tool setter to the caller instead of rendering it. */
function ToolSetterProbe({ onSetter }: { onSetter: (setTool: (tool: ToolId) => void) => void }) {
  onSetter(useActiveTool().setTool)
  return null
}

describe('ShellProviders selection across tools', () => {
  it('drops the selection when the tool changes to a placement tool, with no plan shown', () => {
    let setTool: ((tool: ToolId) => void) | undefined
    const selection = createSelectionStore()
    selection.select(SELECTED_WALL)
    render(
      <NotificationProvider>
        <ThemeProvider>
          <EditorSessionProvider session={createEditorSession(projectWithDrawnWalls())}>
            <SelectionProvider store={selection}>
              <ActiveFloorProvider store={createActiveFloorStore(FLOOR_ID)}>
                <ActiveToolProvider>
                  <EditLayerProvider>
                    <ShellProviders>
                      <ToolSetterProbe onSetter={(setter) => (setTool = setter)} />
                    </ShellProviders>
                  </EditLayerProvider>
                </ActiveToolProvider>
              </ActiveFloorProvider>
            </SelectionProvider>
          </EditorSessionProvider>
        </ThemeProvider>
      </NotificationProvider>,
    )
    expect(selection.getSelectedIds().size).toBe(1)

    act(() => setTool?.('draw-wall'))

    expect(selection.getSelectedIds().size).toBe(0)
  })
})
