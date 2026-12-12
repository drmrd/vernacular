import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DEFAULT_ENVIRONMENT_STATE } from '../../core'
import {
  createEnvironmentSessionStore,
  createSceneSessionStore,
  EnvironmentSessionProvider,
  SceneSessionProvider,
  type EnvironmentSessionStore,
  type SceneSessionStore,
} from '../index'
import { displayButton, openDisplayPanel } from './scene-nav-display-test-support'
import { SceneViewToolbar } from './scene-view-toolbar'
import { useBuildingViewState } from './use-building-view-state'
import { useSceneNavigation } from './use-scene-navigation'

// The Surface edges and Aim guide toggles and the Daylight and Drafting view styles sit behind
// one Display button, so the 3D toolbar keeps to two rows at 1280x720 and the live pane keeps
// its height.

afterEach(cleanup)

const PANEL_TOGGLES = ['Surface edges', 'Aim guide', 'Daylight', 'Drafting']

function ToolbarOverSession() {
  const nav = useSceneNavigation()
  const buildingView = useBuildingViewState()
  return (
    <SceneViewToolbar
      nav={nav}
      buildingView={buildingView}
      edgeOverlay={false}
      onToggleEdgeOverlay={() => {}}
      doorway={null}
    />
  )
}

interface Stores {
  scene: SceneSessionStore
  environment: EnvironmentSessionStore
}

function renderToolbar(): Stores {
  const scene = createSceneSessionStore()
  const environment = createEnvironmentSessionStore({
    ...DEFAULT_ENVIRONMENT_STATE,
    style: 'daylight',
  })
  render(
    <EnvironmentSessionProvider store={environment}>
      <SceneSessionProvider store={scene}>
        <ToolbarOverSession />
        <button type="button">Outside</button>
      </SceneSessionProvider>
    </EnvironmentSessionProvider>,
  )
  return { scene, environment }
}

function toolbar(): HTMLElement {
  return screen.getByRole('toolbar', { name: '3D navigation' })
}

function expectClosed(): void {
  expect(displayButton()).toHaveAttribute('aria-expanded', 'false')
  for (const name of PANEL_TOGGLES) expect(screen.queryByRole('button', { name })).toBeNull()
}

describe('the Display button of the 3D navigation toolbar', () => {
  it('sits collapsed in the secondary tier after the Scene objects group', () => {
    renderToolbar()

    const display = within(toolbar()).getByRole('button', { name: 'Display' })
    const sceneObjects = within(toolbar()).getByRole('group', { name: 'Scene objects' })
    expect(display).toHaveAttribute('aria-expanded', 'false')
    expect(display.closest('.scene-nav-toolbar__secondary')).not.toBeNull()
    expect(sceneObjects.compareDocumentPosition(display)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })

  it('renders none of the display or view style toggles while closed', () => {
    renderToolbar()

    expectClosed()
  })

  it('opens a panel inside the toolbar that holds the display options and view style groups', async () => {
    renderToolbar()

    await openDisplayPanel()

    expect(displayButton()).toHaveAttribute('aria-expanded', 'true')
    const panelId = displayButton().getAttribute('aria-controls') ?? ''
    const panel = document.getElementById(panelId)
    if (!(panel instanceof HTMLElement)) throw new Error('the Display panel is not rendered')
    expect(toolbar()).toContainElement(panel)
    const displayOptions = within(panel).getByRole('group', { name: 'Display options' })
    expect(
      within(displayOptions)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['Surface edges', 'Aim guide'])
    const viewStyle = within(panel).getByRole('group', { name: 'View style' })
    expect(within(viewStyle).getByRole('button', { name: 'Daylight' })).toBeInTheDocument()
    expect(within(viewStyle).getByRole('button', { name: 'Drafting' })).toBeInTheDocument()
  })

  it('stays open while the toggles inside it are activated', async () => {
    const { scene, environment } = renderToolbar()
    await openDisplayPanel()

    await userEvent.click(screen.getByRole('button', { name: 'Aim guide' }))
    await userEvent.click(screen.getByRole('button', { name: 'Drafting' }))

    expect(scene.getSceneSession().aimGuide).toBe(false)
    expect(environment.getEnvironment().style).toBe('drafting')
    expect(displayButton()).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('button', { name: 'Aim guide' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  })

  it('closes on Escape from inside the panel and returns focus to the Display button', async () => {
    renderToolbar()
    await openDisplayPanel()
    screen.getByRole('button', { name: 'Aim guide' }).focus()

    await userEvent.keyboard('{Escape}')

    expectClosed()
    expect(displayButton()).toHaveFocus()
  })

  it('closes on a pointer press outside the panel and the Display button', async () => {
    renderToolbar()
    await openDisplayPanel()

    await userEvent.click(screen.getByRole('button', { name: 'Outside' }))

    expectClosed()
  })

  it('closes when the Display button is activated again', async () => {
    renderToolbar()
    await openDisplayPanel()

    await userEvent.click(displayButton())

    expectClosed()
  })
})
