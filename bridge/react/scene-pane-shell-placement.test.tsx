import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { createScenePlacementStore } from '../scene-placement/scene-placement-store'
import { aPlacement } from '../scene-placement/scene-placement-test-support'
import { cameraControlsHint } from './camera-controls-hint'
import { ScenePlacementProvider } from './scene-placement-context'
import { ScenePaneShell } from './scene-pane-shell'
import { holdPointerLock, releasePointerLock } from './scene-placement-test-support'
import type { NavMode } from './scene-nav-toolbar'

afterEach(() => {
  cleanup()
  releasePointerLock()
})

function mount(mode: NavMode, store = createScenePlacementStore()) {
  const view = render(
    <ScenePlacementProvider store={store}>
      <ScenePaneShell mode={mode} aimGuide={false}>
        <div>canvas stand-in</div>
      </ScenePaneShell>
    </ScenePlacementProvider>,
  )
  const pane = view.container.querySelector<HTMLElement>('.scene-camera-pane')
  if (pane === null) throw new Error('the camera pane is not rendered')
  return { ...view, pane, store }
}

/** Captures the pointer on the canvas inside the pane, as a click on it does in walk mode. */
function capturePointer(): void {
  holdPointerLock(screen.getByText('canvas stand-in'))
}

function hintLines(): string[] {
  const group = screen.getByRole('group', { name: 'Camera controls' })
  return Array.from(group.querySelectorAll('li'), (item) => item.textContent ?? '')
}

describe('ScenePaneShell while a placement takes the pointer', () => {
  it('shows a crosshair cursor and the click-to-place hint in walk mode with a placement held', () => {
    const store = createScenePlacementStore()
    store.set(aPlacement())

    const { pane } = mount('walk', store)
    capturePointer()

    expect(pane.style.cursor).toBe('crosshair')
    expect(hintLines()).toContain('Click to place')
  })

  it('puts the click-to-place line in the place of the drag-to-look line and keeps the rest', () => {
    const store = createScenePlacementStore()
    store.set(aPlacement())

    mount('walk', store)
    capturePointer()

    expect(hintLines()).toEqual(['Click to place', ...cameraControlsHint('walk').slice(1)])
    expect(hintLines()).not.toContain('Drag to look')
  })

  it('follows the placement: crosshair when it starts, the usual cursor and hint when it ends', () => {
    const { pane, store } = mount('walk')
    capturePointer()
    expect(pane.style.cursor).toBe('grab')
    expect(hintLines()).toEqual(cameraControlsHint('walk'))

    act(() => store.set(aPlacement()))
    expect(pane.style.cursor).toBe('crosshair')

    act(() => store.set(null))
    expect(pane.style.cursor).toBe('grab')
    expect(hintLines()).toEqual(cameraControlsHint('walk'))
  })

  it('keeps the orbit cursor and hint in orbit mode with a placement held, where a click selects', () => {
    const store = createScenePlacementStore()
    store.set(aPlacement())

    const { pane } = mount('orbit', store)

    expect(pane.style.cursor).toBe('grab')
    expect(hintLines()).toEqual(cameraControlsHint('orbit'))
  })

  it('works with no provider, as in the scene harness', () => {
    const { container } = render(
      <ScenePaneShell mode="walk" aimGuide={false}>
        <div>canvas stand-in</div>
      </ScenePaneShell>,
    )

    const pane = container.querySelector<HTMLElement>('.scene-camera-pane')
    expect(pane?.style.cursor).toBe('grab')
  })
})
