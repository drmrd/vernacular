import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import {
  inMillimeters,
  liveRegionText,
  nudgeCandidateBy,
  press,
  pressEscape,
} from '../roof/roof-tool-plan-test-support'
import { GROUND_FLOOR_ID, UPPER_FLOOR_ID } from '../roof/roof-tool-test-support'
import {
  addArmButton,
  ARM_FIRST,
  ARM_SECOND,
  ARMED_SENTENCE,
  clickAddArm,
  JOINED_CORNERS,
} from './porch-arm-tool-test-support'
import { onlyThePorch, selectThePorchFromTheUpperFloor } from './porch-other-floor-test-support'
import { activeToolName, mountSelectedPorch, switchToView } from './porch-steps-test-support'
import { porchCorners } from './porch-tool-test-support'

// The middle of the longest open edge of the front porch, where the candidate corner starts.
const CANDIDATE_START = { x: 4000, y: -2500 }

function mountFromTheUpperFloor() {
  const mounted = mountSelectedPorch(undefined, { upperFloor: true })
  selectThePorchFromTheUpperFloor(mounted)
  return mounted
}

type Mounted = ReturnType<typeof mountSelectedPorch>

async function pressEnterOnAddArm(): Promise<void> {
  addArmButton().focus()
  await userEvent.keyboard('{Enter}')
}

function expectArmedOnTheFloorOfThePorch(mounted: Mounted): void {
  expect(mounted.activeFloorId()).toBe(GROUND_FLOOR_ID)
  expect(mounted.selection.getSelectedElements()).toEqual(onlyThePorch(mounted.porch))
  expect(activeToolName()).toBe('Add arm')
}

function expectTheArmOnThePorch(mounted: Mounted): void {
  expect(mounted.dispatched().map((command) => command.type)).toEqual(['floor/set-porch-outline'])
  expect(inMillimeters(porchCorners(mounted.storedPorch()!))).toEqual(inMillimeters(JOINED_CORNERS))
  expect(activeToolName()).toBe('Select')
}

describe('"Add arm" pressed by pointer on a porch of another floor', () => {
  it('opens the floor of the porch, keeps the porch selected, and starts the tool', async () => {
    const mounted = mountFromTheUpperFloor()

    await clickAddArm()

    expectArmedOnTheFloorOfThePorch(mounted)
    expect(liveRegionText()).toBe(ARMED_SENTENCE)
  })

  it('adds an arm to that porch with the next two clicks', async () => {
    const mounted = mountFromTheUpperFloor()
    await clickAddArm()

    mounted.pressAt(ARM_FIRST)
    mounted.pressAt(ARM_SECOND)

    expectTheArmOnThePorch(mounted)
  })

  it('returns to Select on the floor of the porch with Escape', async () => {
    const mounted = mountFromTheUpperFloor()
    await clickAddArm()
    expect(activeToolName()).toBe('Add arm')

    await pressEscape()

    await waitFor(() => expect(activeToolName()).toBe('Select'))
    expect(mounted.activeFloorId()).toBe(GROUND_FLOOR_ID)
    expect(mounted.selection.getSelectedElements()).toEqual(onlyThePorch(mounted.porch))
  })
})

describe('Enter on "Add arm" for a porch of another floor', () => {
  it('opens the floor of the porch, with the focus on the porch in the plan', async () => {
    const mounted = mountFromTheUpperFloor()

    await pressEnterOnAddArm()

    expectArmedOnTheFloorOfThePorch(mounted)
    expect(screen.getByRole('option', { name: /^Porch 1/ })).toHaveFocus()
    expect(liveRegionText()).toBe(ARMED_SENTENCE)
  })

  it('adds an arm to that porch with the arrow keys and two more Enters', async () => {
    const mounted = mountFromTheUpperFloor()
    await pressEnterOnAddArm()

    await nudgeCandidateBy(ARM_FIRST.x - CANDIDATE_START.x, ARM_FIRST.y - CANDIDATE_START.y)
    await press('Enter')
    await nudgeCandidateBy(ARM_SECOND.x - ARM_FIRST.x, ARM_SECOND.y - ARM_FIRST.y)
    await press('Enter')

    expectTheArmOnThePorch(mounted)
  })
})

describe('"Add arm" for a porch of the floor the plan shows', () => {
  it.each([
    ['a click', clickAddArm],
    ['Enter', pressEnterOnAddArm],
  ])('starts the tool after %s with no change of floor', async (_name, activate) => {
    const mounted = mountSelectedPorch(undefined, { upperFloor: true })
    const floorChanged = vi.fn()
    mounted.onFloorChange(floorChanged)

    await activate()

    expectArmedOnTheFloorOfThePorch(mounted)
    expect(floorChanged).not.toHaveBeenCalled()
  })
})

describe('"Add arm" for a porch of another floor while only the 3D view is shown', () => {
  it('stays unavailable with its reason, and a press changes no floor', async () => {
    const mounted = mountFromTheUpperFloor()
    await switchToView('preview')

    await clickAddArm()

    expect(addArmButton()).toHaveAttribute('aria-disabled', 'true')
    expect(addArmButton()).toHaveAccessibleDescription('Show the plan to add an arm')
    expect(mounted.activeFloorId()).toBe(UPPER_FLOOR_ID)
    expect(activeToolName()).toBe('Select')
  })
})
