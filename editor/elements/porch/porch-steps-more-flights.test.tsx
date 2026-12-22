import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { NEW_PORCH_STEPS_WIDTH_MM } from '../../../core'
import { mountPorchWithGround } from './porch-steps-ghost-test-support'
import { ghostAt, pressOnAddSteps, startingPoint } from './porch-steps-keyboard-test-support'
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

  it('arms from the keyboard with the ghost on the side with room, clear of the flight it holds', async () => {
    const porch = frontPorchWithAFlightOnEveryOpenSide()
    const mounted = mountPorchWithGround(porch)

    await pressOnAddSteps('{Enter}')

    expect(mounted.dispatched()).toEqual([])
    const point = startingPoint(mounted)
    mounted.expectGhostToShow(mounted.drawnAt(point))
    const shown = ghostAt(mounted, point).flight
    const alongside = porch.steps.filter((flight) => flight.edgeId === shown.edgeId)
    expect(alongside).toHaveLength(1)
    expect(Math.abs(shown.position - alongside[0]!.position)).toBeGreaterThanOrEqual(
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
