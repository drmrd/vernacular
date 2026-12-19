import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, cleanup, within, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ToolRail } from './tool-rail'
import { EditLayerPanel } from '../tools/edit-layer-panel'
import { ActiveToolProvider } from '../tools/active-tool-provider'
import { BUILTIN_TOOLS } from '../tools/builtin-tools'
import { createToolRegistry, type ToolEntry } from '../tools/tool-entry'
import { ToolRegistryProvider } from '../tools/tool-registry-context'
import { OpeningToolProvider } from '../plan/opening-tool-context'
import { EditLayerProvider } from '../tools/edit-layer-provider'
import {
  ActiveFloorProvider,
  EditorSessionProvider,
  EnvironmentSessionProvider,
  SelectionProvider,
  createActiveFloorStore,
  createEnvironmentSessionStore,
  createSelectionStore,
} from '../../bridge'
import { createEditorSession } from '../../session/testing'
import {
  createEmptyProject,
  createFloor,
  setSiteGradeElevation,
  setSiteTimezone,
  type Project,
} from '../../core'
import { ThemeProvider } from '../design-system'
import { NotificationProvider } from '../design-system/notifications/use-notifications'

function projectWithFloor(): Project {
  const project = createEmptyProject({
    name: 'Test',
    units: 'imperial',
    period: 'modern',
    appVersion: '0.0.0',
  })
  project.floors = [createFloor('Ground', { id: 'g' })]
  return project
}

interface RailOptions {
  readonly registry?: ReturnType<typeof createToolRegistry>
  readonly initialTool?: string
}

function renderRail({ registry = BUILTIN_TOOLS, initialTool }: RailOptions = {}) {
  const session = createEditorSession(projectWithFloor())
  const selection = createSelectionStore()
  const activeFloor = createActiveFloorStore(session.getProject().floors[0]?.id ?? null)
  const environment = createEnvironmentSessionStore()
  const rendered = render(
    <NotificationProvider>
      <ThemeProvider>
        <EditorSessionProvider session={session}>
          <SelectionProvider store={selection}>
            <ActiveFloorProvider store={activeFloor}>
              <EnvironmentSessionProvider store={environment}>
                <ToolRegistryProvider registry={registry}>
                  <ActiveToolProvider {...(initialTool === undefined ? {} : { initialTool })}>
                    <OpeningToolProvider>
                      <EditLayerProvider>
                        <ToolRail />
                      </EditLayerProvider>
                    </OpeningToolProvider>
                  </ActiveToolProvider>
                </ToolRegistryProvider>
              </EnvironmentSessionProvider>
            </ActiveFloorProvider>
          </SelectionProvider>
        </EditorSessionProvider>
      </ThemeProvider>
    </NotificationProvider>,
  )
  return { ...rendered, session }
}

// Cycle 1 (editor/shell/tool-rail.css) declares the kerf rule; cycle 2 pins that
// the rail actually applies it to the Edit layer section and nowhere else.
describe('ToolRail sections', () => {
  afterEach(cleanup)

  it('wraps the Edit layer radiogroup in the kerf-separated section', () => {
    renderRail()

    const editLayer = screen.getByRole('radiogroup', { name: /edit layer/i })
    expect(editLayer.closest('.tool-rail__edit-layer')).not.toBeNull()
  })

  it('keeps the Tools nav outside the kerf-separated section', () => {
    renderRail()

    const toolsNav = screen.getByRole('navigation', { name: /tools/i })
    expect(toolsNav.closest('.tool-rail__edit-layer')).toBeNull()
  })

  it('does not apply the kerf-separated wrapper to a standalone EditLayerPanel', () => {
    // Pins that the wrapper class belongs to the rail's composition, not to the
    // panel itself, so this case already passes.
    render(
      <EditLayerProvider>
        <EditLayerPanel />
      </EditLayerProvider>,
    )

    const editLayer = screen.getByRole('radiogroup', { name: /edit layer/i })
    expect(editLayer.closest('.tool-rail__edit-layer')).toBeNull()
  })
})

describe('ToolRail environment section opening light', () => {
  afterEach(cleanup)

  const USE_BUTTON = /use this light when the project opens/i
  const DEFAULT_STORE_LIGHT = { observedAt: '2026-03-20T10:30', weather: { cloudCover: 0 } }
  const STORED_STATUS = 'Opens at 20 March 2026, 10:30, clear sky.'

  it('places the use-this-light button after the cloud cover slider and before the scene name field', () => {
    renderRail()

    const environment = screen.getByRole('region', { name: /environment/i })
    const button = within(environment).getByRole('button', { name: USE_BUTTON })
    const cloudCover = within(environment).getByLabelText(/cloud cover/i)
    const sceneName = within(environment).getByLabelText(/scene name/i)
    expect(
      cloudCover.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(
      button.compareDocumentPosition(sceneName) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  it('stores the light on screen in the project and reads it back when the button is clicked', async () => {
    const user = userEvent.setup()
    const { session } = renderRail()

    await user.click(screen.getByRole('button', { name: USE_BUTTON }))

    expect(session.getProject().openingLight).toEqual(DEFAULT_STORE_LIGHT)
    expect(screen.getByText(STORED_STATUS)).toBeInTheDocument()
  })
})

function StampOptions() {
  return <p>Stamp options</p>
}

const stamp: ToolEntry = {
  id: 'test-stamp',
  label: 'Stamp',
  cursor: 'crosshair',
  // eslint-disable-next-line @typescript-eslint/naming-convention -- the field is a component, so its name is PascalCase.
  Options: StampOptions,
}
const registryWithStamp = createToolRegistry([...BUILTIN_TOOLS.tools, stamp])

describe('ToolRail active tool options', () => {
  afterEach(cleanup)

  it('shows the options of the active registered tool', () => {
    renderRail({ registry: registryWithStamp, initialTool: 'test-stamp' })

    expect(screen.getByText('Stamp options')).toBeInTheDocument()
  })

  it('hides the options of a registered tool that is not active', () => {
    renderRail({ registry: registryWithStamp, initialTool: 'select' })

    expect(screen.queryByText('Stamp options')).toBeNull()
  })

  it('renders no options when the active tool is not in the registry', () => {
    renderRail({ registry: registryWithStamp, initialTool: 'unregistered-tool' })

    expect(screen.queryByText('Stamp options')).toBeNull()
    expect(screen.queryByLabelText('Opening type')).toBeNull()
  })

  it('shows the opening type chooser while the place-opening tool is active', () => {
    renderRail({ initialTool: 'place-opening' })

    expect(screen.getByLabelText('Opening type')).toBeInTheDocument()
  })

  it('hides the opening type chooser while another tool is active', () => {
    renderRail({ initialTool: 'select' })

    expect(screen.queryByLabelText('Opening type')).toBeNull()
  })
})

describe('ToolRail site section', () => {
  afterEach(cleanup)

  async function commitGroundLevelInInches() {
    const user = userEvent.setup()
    const { session } = renderRail()
    const site = screen.getByRole('region', { name: 'Site' })
    const unitPicker = within(site).getByRole('group', { name: 'Ground level unit' })
    await user.click(within(unitPicker).getByRole('button', { name: 'in' }))
    const field = within(site).getByRole('textbox', { name: 'Ground level' })
    await user.clear(field)
    await user.type(field, '-36{Enter}')
    return { site, session }
  }

  it('keeps keyboard focus in the ground level field after Enter commits', async () => {
    const { site } = await commitGroundLevelInInches()

    expect(within(site).getByRole('textbox', { name: 'Ground level' })).toHaveFocus()
  })

  it('keeps the picked unit selected after Enter commits a ground level', async () => {
    const { site } = await commitGroundLevelInInches()

    const unitPicker = within(site).getByRole('group', { name: 'Ground level unit' })
    expect(within(unitPicker).getByRole('button', { name: 'in' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('shows the earlier ground level in the field after undo', async () => {
    const { site, session } = await commitGroundLevelInInches()
    expect(within(site).getByRole('textbox', { name: 'Ground level' })).toHaveValue('-36')

    act(() => session.undo())

    expect(within(site).getByRole('textbox', { name: 'Ground level' })).toHaveValue('0')
  })

  it('shows a ground level change made outside the panel in the field', () => {
    const { session } = renderRail()

    act(() => {
      session.dispatch(setSiteGradeElevation(-1200))
    })

    const site = screen.getByRole('region', { name: 'Site' })
    expect(within(site).getByRole('textbox', { name: 'Ground level' })).toHaveValue('-3.937')
  })

  it('shows a site change made elsewhere in the timezone field', () => {
    const { session } = renderRail()

    act(() => {
      session.dispatch(setSiteTimezone('Europe/Paris'))
    })

    const site = screen.getByRole('region', { name: 'Site' })
    expect(within(site).getByLabelText(/timezone/i)).toHaveValue('Europe/Paris')
  })
})
