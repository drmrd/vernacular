import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createScenePlacementStore } from '../scene-placement/scene-placement-store'
import { aPlacement } from '../scene-placement/scene-placement-test-support'
import { ScenePlacementProvider } from './scene-placement-context'
import { ScenePlacement } from './scene-placement'
import {
  PLACEMENT_CANVAS_SIZE,
  aimAtPixel,
  aimByPointer,
  drawPlacementFrame,
  holdPointerLock,
  moveEye,
  placementCanvas,
  placementThree,
  releasePointerLock,
  resetPlacementThree,
  turnEye,
} from './scene-placement-test-support'
import type { NavMode } from './scene-nav-toolbar'

vi.mock('@react-three/fiber', async () =>
  (await import('./scene-placement-test-support')).placementFiberStandIn(),
)

beforeEach(resetPlacementThree)
afterEach(() => {
  cleanup()
  releasePointerLock()
})

const CENTER_PX = PLACEMENT_CANVAS_SIZE / 2

function mountWithPlacement(mode: NavMode) {
  const store = createScenePlacementStore()
  const placement = aPlacement()
  store.set(placement)
  const aim = aimByPointer()
  const tree = () => (
    <ScenePlacementProvider store={store}>
      <ScenePlacement aim={aim} mode={mode} />
    </ScenePlacementProvider>
  )
  const view = render(tree())
  const resizePane = (heightPx: number) => {
    placementThree.size = { ...placementThree.size, height: heightPx }
    view.rerender(tree())
  }
  return { aim, placement, resizePane }
}

// The crosshair stays at the center of the view while the eye walks or turns: what is under it
// changes with no pointer event, so the preview has to follow the eye (ADR-0292).
function mountCaptured(mode: NavMode) {
  const mounted = mountWithPlacement(mode)
  holdPointerLock(placementCanvas)
  mounted.aim.mockClear()
  vi.mocked(mounted.placement.onAim).mockClear()
  placementThree.invalidate.mockClear()
  return mounted
}

describe('ScenePlacement while the eye moves under a captured pointer', () => {
  it('aims once when the pointer is captured, with no pointer move', () => {
    const { aim, placement } = mountWithPlacement('walk')

    holdPointerLock(placementCanvas)

    expect(aim).toHaveBeenCalledTimes(1)
    expect(aim.mock.calls[0]?.[0].ndc).toEqual({ x: 0, y: 0 })
    expect(placement.onAim).toHaveBeenCalledWith(aimAtPixel(CENTER_PX, CENTER_PX))
  })

  it('aims again through the center of the view when the eye has walked, and reports it', () => {
    const { aim, placement } = mountCaptured('walk')

    moveEye()
    drawPlacementFrame()

    expect(aim).toHaveBeenCalledTimes(1)
    expect(aim.mock.calls[0]?.[0].ndc).toEqual({ x: 0, y: 0 })
    expect(placement.onAim).toHaveBeenCalledTimes(1)
    expect(placement.onAim).toHaveBeenCalledWith(aimAtPixel(CENTER_PX, CENTER_PX))
  })

  it('aims again when the eye has turned in place', () => {
    const { aim, placement } = mountCaptured('walk')

    turnEye()
    drawPlacementFrame()

    expect(aim).toHaveBeenCalledTimes(1)
    expect(placement.onAim).toHaveBeenCalledTimes(1)
  })

  it('aims once for a move and not again on the frames after it, while the eye stays', () => {
    const { aim } = mountCaptured('walk')

    moveEye()
    drawPlacementFrame()
    drawPlacementFrame()
    drawPlacementFrame()

    expect(aim).toHaveBeenCalledTimes(1)
  })

  it('aims again with the height the pane has now when it resized while the eye stayed', () => {
    const { aim, resizePane } = mountCaptured('walk')
    const taller = PLACEMENT_CANVAS_SIZE * 2

    resizePane(taller)
    moveEye()
    drawPlacementFrame()

    expect(aim).toHaveBeenCalledTimes(1)
    expect(aim.mock.calls[0]?.[0]).toMatchObject({ viewportHeightPx: taller })
  })

  it('does not aim on a frame that the eye did not move for', () => {
    const { aim } = mountWithPlacement('walk')
    holdPointerLock(placementCanvas)

    drawPlacementFrame()
    drawPlacementFrame()

    expect(aim).toHaveBeenCalledTimes(1)
  })

  it('does not aim on eye moves while the pointer is free', () => {
    const { aim, placement } = mountWithPlacement('walk')

    moveEye()
    drawPlacementFrame()

    expect(aim).not.toHaveBeenCalled()
    expect(placement.onAim).not.toHaveBeenCalled()
  })

  it('does not aim in orbit mode, where the pointer is not aiming', () => {
    const { aim, placement } = mountCaptured('orbit')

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
