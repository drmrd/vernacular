import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DEFAULT_ENVIRONMENT_STATE } from '../../core'
import {
  createEnvironmentSessionStore,
  createSceneSessionStore,
  EnvironmentSessionProvider,
  SceneSessionProvider,
} from '../index'
import { renderWithDisplayOpen } from './scene-nav-display-test-support'
import { SceneViewToolbar } from './scene-view-toolbar'
import { useBuildingViewState } from './use-building-view-state'
import { useSceneNavigation } from './use-scene-navigation'

afterEach(cleanup)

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

describe('SceneViewToolbar', () => {
  it('turns the aim guide off in the scene session when its toggle is clicked', async () => {
    const store = createSceneSessionStore()
    await renderWithDisplayOpen(
      <EnvironmentSessionProvider store={createEnvironmentSessionStore()}>
        <SceneSessionProvider store={store}>
          <ToolbarOverSession />
        </SceneSessionProvider>
      </EnvironmentSessionProvider>,
    )

    await userEvent.click(screen.getByRole('button', { name: 'Aim guide' }))

    expect(store.getSceneSession().aimGuide).toBe(false)
    expect(screen.getByRole('button', { name: 'Aim guide' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  })

  it('switches the reveal-interior state between when close and off when its toggle is clicked', async () => {
    const store = createSceneSessionStore()
    render(
      <EnvironmentSessionProvider store={createEnvironmentSessionStore()}>
        <SceneSessionProvider store={store}>
          <ToolbarOverSession />
        </SceneSessionProvider>
      </EnvironmentSessionProvider>,
    )
    expect(store.getSceneSession().revealInterior).toBe('when-close')

    await userEvent.click(screen.getByRole('button', { name: 'Off' }))

    expect(store.getSceneSession().revealInterior).toBe('off')

    await userEvent.click(screen.getByRole('button', { name: 'Near' }))

    expect(store.getSceneSession().revealInterior).toBe('when-close')
  })

  it('offers no color-temperature slider', () => {
    render(
      <EnvironmentSessionProvider store={createEnvironmentSessionStore()}>
        <SceneSessionProvider store={createSceneSessionStore()}>
          <ToolbarOverSession />
        </SceneSessionProvider>
      </EnvironmentSessionProvider>,
    )

    expect(screen.queryByRole('slider', { name: /color temperature/i })).toBeNull()
  })

  it('holds the View style group in the toolbar and switches the environment session to drafting', async () => {
    const environment = createEnvironmentSessionStore({
      ...DEFAULT_ENVIRONMENT_STATE,
      style: 'daylight',
    })
    await renderWithDisplayOpen(
      <EnvironmentSessionProvider store={environment}>
        <SceneSessionProvider store={createSceneSessionStore()}>
          <ToolbarOverSession />
        </SceneSessionProvider>
      </EnvironmentSessionProvider>,
    )
    const group = screen.getByRole('group', { name: 'View style' })
    expect(within(group).getByRole('button', { name: 'Daylight' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    await userEvent.click(within(group).getByRole('button', { name: 'Drafting' }))

    expect(environment.getEnvironment().style).toBe('drafting')
    expect(within(group).getByRole('button', { name: 'Drafting' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('turns the roof off in the scene session when Show roof is clicked in the whole-building view', async () => {
    const store = createSceneSessionStore({ scope: 'building' })
    render(
      <EnvironmentSessionProvider store={createEnvironmentSessionStore()}>
        <SceneSessionProvider store={store}>
          <ToolbarOverSession />
        </SceneSessionProvider>
      </EnvironmentSessionProvider>,
    )

    await userEvent.click(screen.getByRole('button', { name: 'Show roof' }))

    expect(store.getSceneSession().showRoof).toBe(false)
    expect(screen.getByRole('button', { name: 'Show roof' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  })
})
