import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { liveRegionText, pressEscape } from '../roof/roof-tool-plan-test-support'
import { GROUND_FLOOR_ID } from '../roof/roof-tool-test-support'
import { onlyThePorch, selectThePorchFromTheUpperFloor } from './porch-other-floor-test-support'
import { EAST_MIDDLE, mountPorchWithGround } from './porch-steps-ghost-test-support'
import {
  ghostAt,
  pressOnAddSteps,
  readySentence,
  startingPoint,
} from './porch-steps-keyboard-test-support'
import {
  activeToolName,
  addStepsButton,
  clickAddSteps,
  switchToView,
  type MountSelectedPorchOptions,
} from './porch-steps-test-support'

vi.mock('../../../bridge', async (importOriginal) => {
  const { withStubbedSceneCanvas: stubbed } = await import('./porch-steps-scene-pane-test-support')
  return stubbed(await importOriginal<typeof import('../../../bridge')>())
})

const ADD_STEPS_COMMAND = 'floor/add-porch-steps'

function mountFromTheUpperFloor(options: MountSelectedPorchOptions = {}) {
  const mounted = mountPorchWithGround(undefined, { upperFloor: true, ...options })
  selectThePorchFromTheUpperFloor(mounted)
  return mounted
}

type Mounted = ReturnType<typeof mountFromTheUpperFloor>

function expectArmedOnTheFloorOfThePorch(mounted: Mounted): void {
  expect(mounted.activeFloorId()).toBe(GROUND_FLOOR_ID)
  expect(mounted.selection.getSelectedElements()).toEqual(onlyThePorch(mounted.porch))
  expect(activeToolName()).toBe('Add steps')
}

function expectOneFlightMoreOnThePorch(mounted: Mounted): void {
  expect(mounted.dispatched().map((command) => command.type)).toEqual([ADD_STEPS_COMMAND])
  expect(mounted.current().steps).toHaveLength(mounted.porch.steps.length + 1)
  expect(activeToolName()).toBe('Select')
}

describe('"Add steps" pressed by pointer on a porch of another floor', () => {
  it('opens the floor of the porch, keeps the porch selected, and starts the tool', async () => {
    const mounted = mountFromTheUpperFloor()

    await clickAddSteps()

    expectArmedOnTheFloorOfThePorch(mounted)
    expect(liveRegionText()).toBe('Click an open edge of the porch to add steps')
  })

  it('adds a flight to that porch with the next click on a free side', async () => {
    const mounted = mountFromTheUpperFloor()
    await clickAddSteps()

    mounted.pressAt(EAST_MIDDLE)

    expectOneFlightMoreOnThePorch(mounted)
  })

  it('returns to Select on the floor of the porch with Escape', async () => {
    const mounted = mountFromTheUpperFloor()
    await clickAddSteps()
    expect(activeToolName()).toBe('Add steps')

    await pressEscape()

    await waitFor(() => expect(activeToolName()).toBe('Select'))
    expect(mounted.activeFloorId()).toBe(GROUND_FLOOR_ID)
    expect(mounted.selection.getSelectedElements()).toEqual(onlyThePorch(mounted.porch))
  })
})

describe('Enter on "Add steps" for a porch of another floor', () => {
  it('opens the floor of the porch, with the ghost at its starting place', async () => {
    const mounted = mountFromTheUpperFloor()

    await pressOnAddSteps('{Enter}')

    expectArmedOnTheFloorOfThePorch(mounted)
    mounted.expectGhostToShow(mounted.drawnAt(startingPoint(mounted)))
    expect(mounted.ghostFloats()).toBe(false)
    expect(liveRegionText()).toBe(readySentence(ghostAt(mounted, startingPoint(mounted)).name))
  })

  it('leaves the focus on "Add steps", so a second Enter adds the flight to that porch', async () => {
    const mounted = mountFromTheUpperFloor()
    const ghost = ghostAt(mounted, startingPoint(mounted)).flight
    await pressOnAddSteps('{Enter}')
    expect(addStepsButton()).toHaveFocus()

    await userEvent.keyboard('{Enter}')

    expectOneFlightMoreOnThePorch(mounted)
    expect(mounted.current().steps.at(-1)?.edgeId).toBe(ghost.edgeId)
  })
})

describe('"Add steps" in the 3D-only view for a porch of another floor', () => {
  async function pressInThe3dOnlyView() {
    const mounted = mountFromTheUpperFloor({ scenePane: true })
    await switchToView('preview')
    await clickAddSteps()
    return mounted
  }

  it('opens the floor of the porch and leaves the plan hidden', async () => {
    const mounted = await pressInThe3dOnlyView()

    expectArmedOnTheFloorOfThePorch(mounted)
    expect(screen.getByRole('button', { name: '3D view' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('adds the flight to that porch with Enter', async () => {
    const mounted = await pressInThe3dOnlyView()

    await userEvent.keyboard('{Enter}')

    expectOneFlightMoreOnThePorch(mounted)
  })
})

describe('"Add steps" for a porch of the floor the plan shows', () => {
  it.each([
    ['a click', clickAddSteps],
    ['Enter', () => pressOnAddSteps('{Enter}')],
  ])('starts the tool after %s with no change of floor', async (_name, press) => {
    const mounted = mountPorchWithGround(undefined, { upperFloor: true })
    const floorChanged = vi.fn()
    mounted.onFloorChange(floorChanged)

    await press()

    expectArmedOnTheFloorOfThePorch(mounted)
    expect(floorChanged).not.toHaveBeenCalled()
  })
})
