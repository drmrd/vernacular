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

function aimDots(container: HTMLElement): number {
  return container.querySelectorAll('.aim-reticle').length
}

function hintLines(): string[] {
  const group = screen.getByRole('group', { name: 'Camera controls' })
  return Array.from(group.querySelectorAll('li'), (item) => item.textContent ?? '')
}

describe('ScenePaneShell while a placement takes the pointer', () => {
  it('shows the aim dot and the click-to-place hint while the pointer is captured, with the aim guide off, and no crosshair cursor', () => {
    const store = createScenePlacementStore()
    store.set(aPlacement())

    const { container, pane } = mount('walk', store)
    capturePointer()

    expect(aimDots(container)).toBe(1)
    expect(hintLines()).toContain('Click to place')
    expect(pane.style.cursor).toBe('grab')
  })

  it('shows the click-to-aim line and no dot of its own while the pointer is free', () => {
    const store = createScenePlacementStore()
    store.set(aPlacement())

    const { container, pane } = mount('walk', store)

    expect(hintLines()).toEqual(['Click to aim', ...cameraControlsHint('walk').slice(1)])
    expect(aimDots(container)).toBe(0)
    expect(pane.style.cursor).toBe('grab')
  })

  it('puts the click-to-place line in the place of the drag-to-look line and keeps the rest', () => {
    const store = createScenePlacementStore()
    store.set(aPlacement())

    mount('walk', store)
    capturePointer()

    expect(hintLines()).toEqual(['Click to place', ...cameraControlsHint('walk').slice(1)])
    expect(hintLines()).not.toContain('Drag to look')
  })

  it('follows the placement and the capture: the dot and the click-to-place hint only while both hold', () => {
    const { container, store } = mount('walk')
    capturePointer()
    expect(aimDots(container)).toBe(0)
    expect(hintLines()).toEqual(cameraControlsHint('walk'))

    act(() => store.set(aPlacement()))
    expect(aimDots(container)).toBe(1)
    expect(hintLines()).toContain('Click to place')

    releasePointerLock()
    expect(aimDots(container)).toBe(0)
    expect(hintLines()).toContain('Click to aim')

    act(() => store.set(null))
    expect(hintLines()).toEqual(cameraControlsHint('walk'))
  })

  it('keeps the orbit cursor and hint in orbit mode with a placement held, where a click selects', () => {
    const store = createScenePlacementStore()
    store.set(aPlacement())

    const { pane } = mount('orbit', store)

    expect(pane.style.cursor).toBe('grab')
    expect(hintLines()).toEqual(cameraControlsHint('orbit'))
  })

  it.each([
    ['captured', true, 'Click to place steps'],
    ['free', false, 'Click to aim steps'],
  ])(
    'names what the placement places in the walk hint while the pointer is %s',
    (_state, captured, line) => {
      const store = createScenePlacementStore()
      store.set(aPlacement({ placedName: 'steps' }))

      mount('walk', store)
      if (captured) capturePointer()

      expect(hintLines()).toEqual([line, ...cameraControlsHint('walk').slice(1)])
    },
  )

  // A fifth line, or a longer one, would cover the ghost on the small canvas of the split view.
  it('says to walk where the click-to-select line stands in orbit mode, adding no line', () => {
    const store = createScenePlacementStore()
    store.set(aPlacement({ placedName: 'steps' }))

    mount('orbit', store)

    expect(hintLines()).toEqual([
      'Drag to orbit',
      'Right-drag to pan',
      'Scroll to zoom',
      'Walk to place steps',
    ])

    act(() => store.set(null))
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
