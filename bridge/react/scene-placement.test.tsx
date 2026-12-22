import { act, cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createScenePlacementStore } from '../scene-placement/scene-placement-store'
import {
  aPlacement,
  FLOATING_GHOST,
  SNAPPED_GHOST,
} from '../scene-placement/scene-placement-test-support'
import { ScenePlacementProvider } from './scene-placement-context'
import { ScenePlacement } from './scene-placement'
import {
  aimAtPixel,
  aimByPointer,
  clickPixel,
  ghostObjectsDrawn,
  groupsAdded,
  holdPointerLock,
  placementCanvas,
  placementScene,
  placementThree,
  PLACEMENT_CANVAS_SIZE,
  pointer,
  releasePointerLock,
  resetPlacementThree,
  restoreWatchedListeners,
  watchPointerListeners,
} from './scene-placement-test-support'
import type { NavMode } from './scene-nav-toolbar'

vi.mock('@react-three/fiber', async () =>
  (await import('./scene-placement-test-support')).placementFiberStandIn(),
)

beforeEach(resetPlacementThree)
afterEach(() => {
  cleanup()
  releasePointerLock()
  restoreWatchedListeners()
})

const TOLERANCE_PX = 6
const PAST_TOLERANCE_PX = TOLERANCE_PX + 20
const CENTER_PX = PLACEMENT_CANVAS_SIZE / 2

function mount(mode: NavMode, store = createScenePlacementStore()) {
  const aim = aimByPointer()
  const view = render(
    <ScenePlacementProvider store={store}>
      <ScenePlacement aim={aim} mode={mode} />
    </ScenePlacementProvider>,
  )
  const showMode = (next: NavMode) =>
    view.rerender(
      <ScenePlacementProvider store={store}>
        <ScenePlacement aim={aim} mode={next} />
      </ScenePlacementProvider>,
    )
  return { ...view, aim, store, showMode }
}

describe.each<NavMode>(['orbit', 'walk'])('ScenePlacement in %s mode', (mode) => {
  it('calls nothing and draws no ghost with a provider that holds no placement', () => {
    const { aim } = mount(mode)

    pointer('pointermove', 50, 50)
    pointer('pointerleave', 50, 50)
    clickPixel(50, 50)

    expect(aim).not.toHaveBeenCalled()
    expect(ghostObjectsDrawn()).toBe(0)
  })

  it('works without a provider, as in the scene harness, and draws no ghost', () => {
    const aim = aimByPointer()
    render(<ScenePlacement aim={aim} mode={mode} />)

    pointer('pointermove', 50, 50)
    clickPixel(50, 50)

    expect(aim).not.toHaveBeenCalled()
    expect(ghostObjectsDrawn()).toBe(0)
  })

  it('puts the held ghost on the persistent scene, beside the scene root, and not on any root', () => {
    const { store } = mount(mode)

    act(() => store.set(aPlacement()))

    expect(placementScene.add).toHaveBeenCalledTimes(1)
    expect(ghostObjectsDrawn()).toBeGreaterThan(0)
  })

  it('draws the ghost again when the store holds another one, and none when it holds none', () => {
    const { store } = mount(mode)
    act(() => store.set(aPlacement({ ghost: SNAPPED_GHOST })))
    const drawnSnapped = ghostObjectsDrawn()

    act(() => store.set(aPlacement({ ghost: FLOATING_GHOST })))
    expect(ghostObjectsDrawn()).toBe(drawnSnapped)

    act(() => store.set(aPlacement({ ghost: null })))
    expect(ghostObjectsDrawn()).toBe(0)

    act(() => store.set(aPlacement({ ghost: SNAPPED_GHOST })))
    expect(ghostObjectsDrawn()).toBe(drawnSnapped)
  })

  it('asks for a frame after each change of the ghost, which the on-demand canvas needs', () => {
    const { store } = mount(mode)
    placementThree.invalidate.mockClear()

    act(() => store.set(aPlacement()))
    expect(placementThree.invalidate).toHaveBeenCalled()

    placementThree.invalidate.mockClear()
    act(() => store.set(aPlacement({ ghost: FLOATING_GHOST })))
    expect(placementThree.invalidate).toHaveBeenCalled()

    placementThree.invalidate.mockClear()
    act(() => store.set(null))
    expect(placementThree.invalidate).toHaveBeenCalled()
  })

  it('empties the ghost before it takes its group from the scene on unmount', () => {
    const { store, unmount } = mount(mode)
    act(() => store.set(aPlacement()))
    let drawnWhenRemoved = -1
    placementScene.remove.mockImplementation(() => {
      drawnWhenRemoved = ghostObjectsDrawn()
    })

    unmount()

    expect(placementScene.remove).toHaveBeenCalledTimes(1)
    expect(placementScene.remove).toHaveBeenCalledWith(groupsAdded()[0])
    expect(drawnWhenRemoved).toBe(0)
  })

  it('empties the ghost and takes its group from the scene when the placement ends', () => {
    const { store } = mount(mode)
    act(() => store.set(aPlacement()))
    let drawnWhenRemoved = -1
    placementScene.remove.mockImplementation(() => {
      drawnWhenRemoved = ghostObjectsDrawn()
    })

    act(() => store.set(null))

    expect(placementScene.remove).toHaveBeenCalledTimes(1)
    expect(placementScene.remove).toHaveBeenCalledWith(groupsAdded()[0])
    expect(drawnWhenRemoved).toBe(0)
  })
})

describe('ScenePlacement in walk mode while the pointer is free', () => {
  it('takes nothing from the pointer while a placement is held', () => {
    const { store, aim } = mount('walk')
    const placement = aPlacement()
    act(() => store.set(placement))

    pointer('pointermove', 50, 50)
    pointer('pointerleave', 50, 50)
    clickPixel(50, 50)

    expect(aim).not.toHaveBeenCalled()
    expect(placement.onAim).not.toHaveBeenCalled()
    expect(placement.onLeave).not.toHaveBeenCalled()
    expect(placement.onPlace).not.toHaveBeenCalled()
  })
})

describe('ScenePlacement in walk mode while the pointer is captured', () => {
  beforeEach(() => holdPointerLock(placementCanvas))

  it('aims at the center of the view when the pointer is captured, whatever position a pointer event carries', () => {
    const { store, aim } = mount('walk')
    const placement = aPlacement()
    act(() => store.set(placement))

    pointer('pointermove', PLACEMENT_CANVAS_SIZE / 4, PLACEMENT_CANVAS_SIZE / 4)

    expect(aim).toHaveBeenCalledTimes(1)
    expect(aim.mock.calls[0]![0]).toMatchObject({
      ndc: { x: 0, y: 0 },
      viewportHeightPx: PLACEMENT_CANVAS_SIZE,
    })
    expect(placement.onAim).toHaveBeenCalledTimes(1)
    expect(placement.onAim).toHaveBeenCalledWith(aimAtPixel(CENTER_PX, CENTER_PX))
    expect(placement.onPlace).not.toHaveBeenCalled()
  })

  it('does not aim again for a ghost move through the store, which passes through no placement', () => {
    const { store, aim } = mount('walk')
    act(() => store.set(aPlacement()))
    const moved = aPlacement({ ghost: FLOATING_GHOST })

    act(() => {
      store.set(null)
      store.set(moved)
    })

    expect(aim).toHaveBeenCalledTimes(1)
    expect(moved.onAim).not.toHaveBeenCalled()
  })

  it('calls no handler and keeps the ghost when the pointer is freed', () => {
    const { store } = mount('walk')
    const placement = aPlacement()
    act(() => store.set(placement))
    const drawn = ghostObjectsDrawn()
    vi.mocked(placement.onAim).mockClear()

    pointer('pointerleave', 10, 10)
    releasePointerLock()

    expect(placement.onAim).not.toHaveBeenCalled()
    expect(placement.onLeave).not.toHaveBeenCalled()
    expect(placement.onPlace).not.toHaveBeenCalled()
    expect(ghostObjectsDrawn()).toBe(drawn)
  })

  it('places once, with the aim at the release, after a press and release within the tolerance', () => {
    const { store } = mount('walk')
    const placement = aPlacement()
    act(() => store.set(placement))

    pointer('pointerdown', 100, 100)
    pointer('pointerup', 100 + TOLERANCE_PX - 1, 100)

    expect(placement.onPlace).toHaveBeenCalledTimes(1)
    expect(placement.onPlace).toHaveBeenCalledWith(aimAtPixel(100 + TOLERANCE_PX - 1, 100))
  })

  it('places where a touch tap lands, with no move before it', () => {
    const { store } = mount('walk')
    const placement = aPlacement()
    act(() => store.set(placement))
    vi.mocked(placement.onAim).mockClear()

    clickPixel(30, 170)

    expect(placement.onAim).not.toHaveBeenCalled()
    expect(placement.onPlace).toHaveBeenCalledWith(aimAtPixel(30, 170))
  })

  it('places nothing after a press, a move past the tolerance, and a release, which is not a click', () => {
    const { store } = mount('walk')
    const placement = aPlacement()
    act(() => store.set(placement))

    pointer('pointerdown', 100, 100)
    pointer('pointermove', 100 + PAST_TOLERANCE_PX, 100)
    pointer('pointerup', 100 + PAST_TOLERANCE_PX, 100)

    expect(placement.onPlace).not.toHaveBeenCalled()
  })

  it('places nothing for a secondary button', () => {
    const { store } = mount('walk')
    const placement = aPlacement()
    act(() => store.set(placement))

    clickPixel(100, 100, 2)

    expect(placement.onPlace).not.toHaveBeenCalled()
  })

  it('stops taking the pointer once the placement is gone, and takes it again for a new one', () => {
    const { store } = mount('walk')
    const first = aPlacement()
    act(() => store.set(first))
    act(() => store.set(null))
    vi.mocked(first.onAim).mockClear()

    pointer('pointermove', 50, 50)
    clickPixel(50, 50)
    expect(first.onAim).not.toHaveBeenCalled()
    expect(first.onPlace).not.toHaveBeenCalled()

    const second = aPlacement()
    act(() => store.set(second))
    pointer('pointermove', 50, 50)
    expect(second.onAim).toHaveBeenCalledTimes(1)
  })

  it('calls the handlers of the placement that is held now, not of the one it started with', () => {
    const { store } = mount('walk')
    const first = aPlacement()
    const second = aPlacement()
    act(() => store.set(first))
    act(() => store.set(second))

    clickPixel(60, 60)

    expect(first.onPlace).not.toHaveBeenCalled()
    expect(second.onPlace).toHaveBeenCalledTimes(1)
  })
})

describe('ScenePlacement in orbit mode', () => {
  it('leaves every pointer gesture of the pane alone while a placement is held', () => {
    const { store, aim } = mount('orbit')
    const placement = aPlacement()
    act(() => store.set(placement))

    pointer('pointermove', 50, 50)
    pointer('pointerleave', 50, 50)
    clickPixel(50, 50)

    expect(aim).not.toHaveBeenCalled()
    expect(placement.onAim).not.toHaveBeenCalled()
    expect(placement.onLeave).not.toHaveBeenCalled()
    expect(placement.onPlace).not.toHaveBeenCalled()
  })

  it('puts no pointer listener on the canvas while a placement is held', () => {
    const listeners = watchPointerListeners()
    const { store } = mount('orbit')

    act(() => store.set(aPlacement()))

    expect(listeners.added()).toEqual([])
  })
})

describe('ScenePlacement when the camera mode changes', () => {
  it('starts taking the pointer on a change to walk without a remount, and stops on a change back', () => {
    holdPointerLock(placementCanvas)
    const { store, showMode } = mount('orbit')
    const placement = aPlacement()
    act(() => store.set(placement))
    pointer('pointermove', 50, 50)
    expect(placement.onAim).not.toHaveBeenCalled()

    showMode('walk')
    pointer('pointermove', 50, 50)
    expect(placement.onAim).toHaveBeenCalledTimes(1)

    showMode('orbit')
    pointer('pointermove', 60, 60)
    clickPixel(60, 60)
    expect(placement.onAim).toHaveBeenCalledTimes(1)
    expect(placement.onPlace).not.toHaveBeenCalled()
  })

  it('keeps the ghost, and its group, through the change', () => {
    const { store, showMode } = mount('orbit')
    act(() => store.set(aPlacement()))
    const drawn = ghostObjectsDrawn()

    showMode('walk')
    showMode('orbit')

    expect(ghostObjectsDrawn()).toBe(drawn)
    expect(placementScene.add).toHaveBeenCalledTimes(1)
    expect(placementScene.remove).not.toHaveBeenCalled()
  })

  it('puts no pointer listener on the canvas in walk mode while no placement is held', () => {
    holdPointerLock(placementCanvas)
    const listeners = watchPointerListeners()

    mount('walk')

    expect(listeners.added()).toEqual([])
  })
})
