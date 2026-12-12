import { describe, it, expect, afterEach, onTestFinished, vi } from 'vitest'
import { render, screen, cleanup, within, fireEvent } from '@testing-library/react'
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

function displayPanel(): HTMLElement {
  const panel = document.getElementById(displayButton().getAttribute('aria-controls') ?? '')
  if (!(panel instanceof HTMLElement)) throw new Error('the Display panel is not rendered')
  return panel
}

/** Records whether an Escape keydown reaches the window, where the editor keybindings listen. */
function listenForEscapeAtWindow(): { reached: () => boolean } {
  let reached = false
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') reached = true
  }
  window.addEventListener('keydown', onKeyDown)
  onTestFinished(() => window.removeEventListener('keydown', onKeyDown))
  return { reached: () => reached }
}

/**
 * Shifts where the Display button reports itself in the viewport, as a scroll of the toolbar
 * or the page would. jsdom lays nothing out, so the button's rectangle is the only layout the
 * panel can read.
 */
function shiftDisplayButton(dx: number, dy: number): void {
  const button = displayButton()
  const before = button.getBoundingClientRect()
  const after = new DOMRect(before.x + dx, before.y + dy, before.width, before.height)
  vi.spyOn(button, 'getBoundingClientRect').mockReturnValue(after)
  onTestFinished(() => {
    vi.restoreAllMocks()
  })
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

describe('dismissing the Display panel', () => {
  it('closes on Escape from the Display button just after a click opens it and keeps focus there', async () => {
    renderToolbar()
    await openDisplayPanel()
    expect(displayButton()).toHaveFocus()

    await userEvent.keyboard('{Escape}')

    expectClosed()
    expect(displayButton()).toHaveFocus()
  })

  it('closes on Escape from the Display button just after the keyboard opens it', async () => {
    renderToolbar()
    displayButton().focus()
    await userEvent.keyboard('{Enter}')
    expect(displayButton()).toHaveAttribute('aria-expanded', 'true')

    await userEvent.keyboard('{Escape}')

    expectClosed()
    expect(displayButton()).toHaveFocus()
  })

  it.each([
    ['the Display button', () => displayButton()],
    ['a toggle inside the panel', () => screen.getByRole('button', { name: 'Aim guide' })],
  ])(
    'keeps the Escape that closes it from %s away from window keybindings such as Deselect',
    async (_from, focusTarget) => {
      const escape = listenForEscapeAtWindow()
      renderToolbar()
      await openDisplayPanel()
      focusTarget().focus()

      await userEvent.keyboard('{Escape}')

      expectClosed()
      expect(escape.reached()).toBe(false)
    },
  )

  it('lets Escape on the closed Display button reach window keybindings', async () => {
    const escape = listenForEscapeAtWindow()
    renderToolbar()
    displayButton().focus()

    await userEvent.keyboard('{Escape}')

    expect(escape.reached()).toBe(true)
  })

  it('closes when the window resizes, since the fixed panel no longer sits under the button', async () => {
    renderToolbar()
    await openDisplayPanel()

    fireEvent(window, new Event('resize'))

    expectClosed()
  })

  it('closes when the toolbar scrolls the Display button away from where the panel opened', async () => {
    renderToolbar()
    await openDisplayPanel()

    shiftDisplayButton(-48, 0)
    fireEvent.scroll(toolbar())

    expectClosed()
  })

  it('closes when the document scrolls the Display button away from where the panel opened', async () => {
    renderToolbar()
    await openDisplayPanel()

    shiftDisplayButton(0, -120)
    fireEvent.scroll(document)

    expectClosed()
  })

  it('stays open when the toolbar reports a scroll that leaves the Display button in place', async () => {
    renderToolbar()
    await openDisplayPanel()

    fireEvent.scroll(toolbar())

    expect(displayButton()).toHaveAttribute('aria-expanded', 'true')
  })

  it('stays open when an unrelated container that does not hold the Display button scrolls', async () => {
    renderToolbar()
    await openDisplayPanel()
    const unrelated = document.createElement('div')
    document.body.appendChild(unrelated)
    onTestFinished(() => unrelated.remove())

    fireEvent.scroll(unrelated)

    expect(displayButton()).toHaveAttribute('aria-expanded', 'true')
  })

  it('stays open when a scroll starts inside the panel', async () => {
    renderToolbar()
    await openDisplayPanel()

    fireEvent.scroll(displayPanel())

    expect(displayButton()).toHaveAttribute('aria-expanded', 'true')
  })
})
