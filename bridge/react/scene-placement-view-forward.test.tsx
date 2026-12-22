import { act, cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { Point } from '../../core'
import { createScenePlacementStore } from '../scene-placement/scene-placement-store'
import { aPlacement } from '../scene-placement/scene-placement-test-support'
import { ScenePlacement } from './scene-placement'
import { ScenePlacementProvider } from './scene-placement-context'
import type { NavMode } from './scene-nav-toolbar'
import {
  aimByPointer,
  drawPlacementFrame,
  faceEye,
  faceStraightDown,
  resetPlacementThree,
} from './scene-placement-test-support'

vi.mock('@react-three/fiber', async () =>
  (await import('./scene-placement-test-support')).placementFiberStandIn(),
)

beforeEach(resetPlacementThree)
afterEach(cleanup)

const PLAN_NORTH: Point = { x: 0, y: 1 }
const PLAN_SOUTH: Point = { x: 0, y: -1 }
const PLAN_WEST: Point = { x: -1, y: 0 }

function mount(mode: NavMode) {
  const store = createScenePlacementStore()
  render(
    <ScenePlacementProvider store={store}>
      <ScenePlacement aim={aimByPointer()} mode={mode} />
    </ScenePlacementProvider>,
  )
  return store
}

function expectForward(actual: Point | null, expected: Point): void {
  expect(actual).not.toBeNull()
  expect(actual!.x).toBeCloseTo(expected.x, 6)
  expect(actual!.y).toBeCloseTo(expected.y, 6)
}

describe.each<NavMode>(['orbit', 'walk'])('the view forward of the 3D pane in %s mode', (mode) => {
  it('reports no direction before a placement is held', () => {
    const store = mount(mode)

    expect(store.getViewForward()).toBeNull()
  })

  it('reports the way the camera looks in plan as soon as a placement is held', () => {
    faceEye(PLAN_SOUTH)
    const store = mount(mode)

    act(() => store.set(aPlacement()))

    expectForward(store.getViewForward(), PLAN_SOUTH)
  })

  it('reports plan north for a camera that has not turned, as the world maps plan y to its negative z', () => {
    const store = mount(mode)

    act(() => store.set(aPlacement()))

    expectForward(store.getViewForward(), PLAN_NORTH)
  })

  it('reports the new direction after the camera turns and a frame is drawn', () => {
    const store = mount(mode)
    act(() => store.set(aPlacement()))

    faceEye(PLAN_WEST)
    drawPlacementFrame()

    expectForward(store.getViewForward(), PLAN_WEST)
  })

  it('reports no direction for a camera that looks straight down, so the arrow keys keep the plan directions', () => {
    faceStraightDown()
    const store = mount(mode)

    act(() => store.set(aPlacement()))

    expect(store.getViewForward()).toBeNull()
  })

  it('reports no direction once the camera turns to look straight down and a frame is drawn', () => {
    const store = mount(mode)
    act(() => store.set(aPlacement()))

    faceStraightDown()
    drawPlacementFrame()

    expect(store.getViewForward()).toBeNull()
  })

  it('reports a direction of unit length for a camera that looks level at no plan axis', () => {
    const store = mount(mode)
    act(() => store.set(aPlacement()))

    faceEye({ x: 3, y: 4 })
    drawPlacementFrame()

    expectForward(store.getViewForward(), { x: 0.6, y: 0.8 })
  })
})
