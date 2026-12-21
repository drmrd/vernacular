import { act, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { NEW_PORCH_STEPS_WIDTH_MM } from '../../../core'
import {
  frontPorchWithAFlightOnEveryOpenSide,
  frontPorchWithNoRoomForAFlight,
} from './porch-steps-room-test-support'
import { addStepsButton, mountSelectedPorch } from './porch-steps-test-support'

afterEach(cleanup)

describe('"Add steps" on a porch whose open sides all hold a flight, one of them with room left', () => {
  it('stays available, with no reason given', () => {
    mountSelectedPorch(frontPorchWithAFlightOnEveryOpenSide())

    expect(addStepsButton()).not.toHaveAttribute('aria-disabled', 'true')
    expect(addStepsButton()).not.toHaveAccessibleDescription()
  })

  it('adds a flight from the keyboard on the side with room, clear of the flight it holds', async () => {
    const porch = frontPorchWithAFlightOnEveryOpenSide()
    const { dispatched, storedPorch } = mountSelectedPorch(porch)
    act(() => addStepsButton().focus())

    await userEvent.keyboard('{Enter}')

    expect(dispatched().map((command) => command.type)).toEqual(['floor/add-porch-steps'])
    const steps = storedPorch()!.steps
    expect(steps).toHaveLength(porch.steps.length + 1)
    const added = steps.at(-1)!
    const alongside = porch.steps.filter((flight) => flight.edgeId === added.edgeId)
    expect(alongside).toHaveLength(1)
    expect(Math.abs(added.position - alongside[0]!.position)).toBeGreaterThanOrEqual(
      NEW_PORCH_STEPS_WIDTH_MM,
    )
  })
})

describe('"Add steps" on a porch with no room left on any open side', () => {
  it('is unavailable and says that no open side has room for steps', () => {
    mountSelectedPorch(frontPorchWithNoRoomForAFlight())

    expect(addStepsButton()).toHaveAttribute('aria-disabled', 'true')
    expect(addStepsButton()).toHaveAccessibleDescription('No open side has room for steps')
  })
})
