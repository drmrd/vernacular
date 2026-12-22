import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createScenePlacementStore } from '../scene-placement/scene-placement-store'
import { aPlacement } from '../scene-placement/scene-placement-test-support'
import { ScenePlacementProvider } from './scene-placement-context'
import { ScenePlacement } from './scene-placement'
import {
  aimAtPixel,
  aimByPointer,
  drawPlacementFrame,
  moveEye,
  placementThree,
  pointer,
  resetPlacementThree,
  turnEye,
} from './scene-placement-test-support'
import type { NavMode } from './scene-nav-toolbar'

vi.mock('@react-three/fiber', async () =>
  (await import('./scene-placement-test-support')).placementFiberStandIn(),
)

beforeEach(resetPlacementThree)
afterEach(cleanup)

const POINTER_X = 192
const POINTER_Y = 64

// The pointer rests on the canvas while the eye walks or turns: what is under it changes with
// no pointer event, so the preview has to follow the eye (ADR-0292).
function mountWithPointerAt(mode: NavMode) {
  const store = createScenePlacementStore()
  const placement = aPlacement()
  store.set(placement)
  const aim = aimByPointer()
  render(
    <ScenePlacementProvider store={store}>
      <ScenePlacement aim={aim} mode={mode} />
    </ScenePlacementProvider>,
  )
  pointer('pointermove', POINTER_X, POINTER_Y)
  aim.mockClear()
  vi.mocked(placement.onAim).mockClear()
  placementThree.invalidate.mockClear()
  return { aim, placement }
}

describe('ScenePlacement while the eye moves under a pointer that rests', () => {
  it('aims again at the same pointer position when the eye has walked, and reports it', () => {
    const { aim, placement } = mountWithPointerAt('walk')

    moveEye()
    drawPlacementFrame()

    expect(aim).toHaveBeenCalledTimes(1)
    expect(aim.mock.calls[0]?.[0].ndc).toEqual({ x: 0.5, y: 0.5 })
    expect(placement.onAim).toHaveBeenCalledTimes(1)
    expect(placement.onAim).toHaveBeenCalledWith(aimAtPixel(POINTER_X, POINTER_Y))
  })

  it('aims again when the eye has turned in place', () => {
    const { aim, placement } = mountWithPointerAt('walk')

    turnEye()
    drawPlacementFrame()

    expect(aim).toHaveBeenCalledTimes(1)
    expect(placement.onAim).toHaveBeenCalledTimes(1)
  })

  it('aims once for a move and not again on the frames after it, while the eye stays', () => {
    const { aim } = mountWithPointerAt('walk')

    moveEye()
    drawPlacementFrame()
    drawPlacementFrame()
    drawPlacementFrame()

    expect(aim).toHaveBeenCalledTimes(1)
  })

  it('does not aim on a frame that the eye did not move for', () => {
    const { aim, placement } = mountWithPointerAt('walk')

    drawPlacementFrame()

    expect(aim).not.toHaveBeenCalled()
    expect(placement.onAim).not.toHaveBeenCalled()
  })

  it('does not aim before the pointer has been over the canvas', () => {
    const store = createScenePlacementStore()
    const placement = aPlacement()
    store.set(placement)
    const aim = aimByPointer()
    render(
      <ScenePlacementProvider store={store}>
        <ScenePlacement aim={aim} mode="walk" />
      </ScenePlacementProvider>,
    )

    moveEye()
    drawPlacementFrame()

    expect(aim).not.toHaveBeenCalled()
    expect(placement.onAim).not.toHaveBeenCalled()
  })

  it('does not aim after the pointer has left the canvas', () => {
    const { aim, placement } = mountWithPointerAt('walk')
    pointer('pointerleave', POINTER_X, POINTER_Y)

    moveEye()
    drawPlacementFrame()

    expect(aim).not.toHaveBeenCalled()
    expect(placement.onAim).not.toHaveBeenCalled()
  })

  it('does not aim in orbit mode, where the pointer is not aiming', () => {
    const { aim, placement } = mountWithPointerAt('orbit')

    moveEye()
    drawPlacementFrame()

    expect(aim).not.toHaveBeenCalled()
    expect(placement.onAim).not.toHaveBeenCalled()
  })

  it('does not aim with no placement held', () => {
    const store = createScenePlacementStore()
    const aim = aimByPointer()
    render(
      <ScenePlacementProvider store={store}>
        <ScenePlacement aim={aim} mode="walk" />
      </ScenePlacementProvider>,
    )

    moveEye()
    drawPlacementFrame()

    expect(aim).not.toHaveBeenCalled()
  })
})
