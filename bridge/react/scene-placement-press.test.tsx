import { act, cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createScenePlacementStore } from '../scene-placement/scene-placement-store'
import { aPlacement } from '../scene-placement/scene-placement-test-support'
import { ScenePlacementProvider } from './scene-placement-context'
import { ScenePlacement } from './scene-placement'
import {
  aimAtPixel,
  aimByPointer,
  holdPointerLock,
  placementCanvas,
  PLACEMENT_CANVAS_SIZE,
  pointer,
  releasePointerLock,
  resetPlacementThree,
} from './scene-placement-test-support'

vi.mock('@react-three/fiber', async () =>
  (await import('./scene-placement-test-support')).placementFiberStandIn(),
)

beforeEach(resetPlacementThree)
afterEach(() => {
  cleanup()
  releasePointerLock()
})

function mountInWalk() {
  const store = createScenePlacementStore()
  render(
    <ScenePlacementProvider store={store}>
      <ScenePlacement aim={aimByPointer()} mode="walk" />
    </ScenePlacementProvider>,
  )
  return { store }
}

const CENTER_PX = PLACEMENT_CANVAS_SIZE / 2

describe('a press in the 3D pane while the pointer is captured', () => {
  it('aims at the center of the view before the release places with that same aim', () => {
    holdPointerLock(placementCanvas)
    const { store } = mountInWalk()
    const placement = aPlacement()
    act(() => store.set(placement))
    vi.mocked(placement.onAim).mockClear()
    const centerAim = aimAtPixel(CENTER_PX, CENTER_PX)

    pointer('pointerdown', 30, 170)

    expect(placement.onAim).toHaveBeenCalledTimes(1)
    expect(placement.onAim).toHaveBeenCalledWith(centerAim)
    expect(placement.onPlace).not.toHaveBeenCalled()

    pointer('pointerup', 30, 170)

    expect(placement.onPlace).toHaveBeenCalledTimes(1)
    expect(placement.onPlace).toHaveBeenCalledWith(centerAim)
  })
})

describe('a press in the 3D pane that began before a click could place', () => {
  it('places nothing when the pointer is captured before the release', () => {
    const { store } = mountInWalk()
    const placement = aPlacement()
    act(() => store.set(placement))

    pointer('pointerdown', 30, 170)
    holdPointerLock(placementCanvas)
    pointer('pointerup', 30, 170)

    expect(placement.onPlace).not.toHaveBeenCalled()
  })

  it('places nothing when a placement is held only after the press', () => {
    holdPointerLock(placementCanvas)
    const { store } = mountInWalk()
    const placement = aPlacement()

    pointer('pointerdown', 30, 170)
    act(() => store.set(placement))
    pointer('pointerup', 30, 170)

    expect(placement.onPlace).not.toHaveBeenCalled()
  })

  it('places nothing with a release after the capture was lost and taken again', () => {
    holdPointerLock(placementCanvas)
    const { store } = mountInWalk()
    const placement = aPlacement()
    act(() => store.set(placement))

    pointer('pointerdown', 30, 170)
    releasePointerLock()
    pointer('pointerup', 30, 170)
    pointer('pointerdown', 30, 170)
    holdPointerLock(placementCanvas)
    pointer('pointerup', 30, 170)

    expect(placement.onPlace).not.toHaveBeenCalled()
  })
})
